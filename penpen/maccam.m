// Camera capture for macOS, run by penpen/capture.py.
//
// OpenCV and ffmpeg pick a USB camera's slow uncompressed mode on macOS (10 fps on an OV9281 at 1280x800),
// and macOS has no exposure setting for USB cameras. This picks the fast format itself and sets the exposure
// with UVC requests straight to the camera.
//
//   maccam list                                        one JSON line per camera: {"index", "name", "id"}
//   maccam stream INDEX WIDTH HEIGHT FPS EXPOSURE      frames on stdout; 0 0 0 takes any size; EXPOSURE in 100 us, 0 = automatic
//   maccam uvc INDEX                                   the camera's exposure controls, as JSON
//
// Each frame is a header of uint32 width, uint32 height and float64 capture time (seconds, host clock),
// then width*height bytes of grey (the picture's luma, which is the whole picture for a mono camera).
#import <AVFoundation/AVFoundation.h>
#import <CoreMedia/CoreMedia.h>
#import <CoreVideo/CoreVideo.h>
#import <IOKit/IOKitLib.h>
#import <IOKit/IOCFPlugIn.h>
#import <IOKit/usb/IOUSBLib.h>
#include <signal.h>
#include <unistd.h>

static void fail(NSString *msg) {
  fprintf(stderr, "%s\n", msg.UTF8String);
  exit(1);
}

static NSArray<AVCaptureDevice *> *cameras(void) {
  NSArray *types = @[AVCaptureDeviceTypeExternal, AVCaptureDeviceTypeBuiltInWideAngleCamera, AVCaptureDeviceTypeContinuityCamera];
  NSArray *all = [AVCaptureDeviceDiscoverySession discoverySessionWithDeviceTypes:types mediaType:AVMediaTypeVideo
                                                                          position:AVCaptureDevicePositionUnspecified].devices;
  // USB cameras first, in a fixed order, so their numbers don't move when a phone comes and goes.
  return [all sortedArrayUsingComparator:^NSComparisonResult(AVCaptureDevice *a, AVCaptureDevice *b) {
    BOOL ea = [a.deviceType isEqual:AVCaptureDeviceTypeExternal], eb = [b.deviceType isEqual:AVCaptureDeviceTypeExternal];
    if (ea != eb) return ea ? NSOrderedAscending : NSOrderedDescending;
    return [a.uniqueID compare:b.uniqueID];
  }];
}

static AVCaptureDevice *camera(int index) {
  NSArray *all = cameras();
  if (index < 0 || index >= (int)all.count) fail([NSString stringWithFormat:@"Camera %d did not open. There are %lu cameras.", index, all.count]);
  return all[index];
}

// ---- UVC requests ----------------------------------------------------------------------------------

typedef struct { IOUSBDeviceInterface **dev; int interface, terminal; } UVC;

enum { SET_CUR = 0x01, GET_CUR = 0x81, GET_MIN = 0x82, GET_MAX = 0x83,
       CT_AE_MODE = 0x02, CT_AE_PRIORITY = 0x03, CT_EXPOSURE_TIME = 0x04 };

// A USB camera's uniqueID is 0x<location id><vendor id, 4 hex><product id, 4 hex>.
static UVC uvc_open(AVCaptureDevice *cam) {
  UVC u = {NULL, -1, -1};
  if (![cam.deviceType isEqual:AVCaptureDeviceTypeExternal]) return u;
  unsigned long long id = strtoull(cam.uniqueID.UTF8String, NULL, 16);
  UInt32 location = (UInt32)(id >> 32);
  io_iterator_t it;
  if (IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching(kIOUSBDeviceClassName), &it) != KERN_SUCCESS) return u;
  io_service_t s;
  while (!u.dev && (s = IOIteratorNext(it))) {
    CFNumberRef loc = IORegistryEntryCreateCFProperty(s, CFSTR(kUSBDevicePropertyLocationID), kCFAllocatorDefault, 0);
    UInt32 here = 0;
    if (loc) { CFNumberGetValue(loc, kCFNumberSInt32Type, &here); CFRelease(loc); }
    if (here == location) {
      IOCFPlugInInterface **plugin = NULL;
      SInt32 score;
      if (IOCreatePlugInInterfaceForService(s, kIOUSBDeviceUserClientTypeID, kIOCFPlugInInterfaceID, &plugin, &score) == KERN_SUCCESS && plugin) {
        (*plugin)->QueryInterface(plugin, CFUUIDGetUUIDBytes(kIOUSBDeviceInterfaceID), (LPVOID *)&u.dev);
        (*plugin)->Release(plugin);
      }
    }
    IOObjectRelease(s);
  }
  IOObjectRelease(it);
  if (!u.dev) return u;
  // Find the video control interface and its camera terminal in the configuration descriptor.
  IOUSBConfigurationDescriptorPtr config;
  if ((*u.dev)->GetConfigurationDescriptorPtr(u.dev, 0, &config) != kIOReturnSuccess) return u;
  const UInt8 *p = (const UInt8 *)config, *end = p + USBToHostWord(config->wTotalLength);
  int inControl = 0;
  for (; p + 2 <= end && p[0] >= 2; p += p[0]) {
    if (p[1] == 4) {  // interface
      inControl = p[5] == 14 && p[6] == 1;  // video class, control subclass
      if (inControl && u.interface < 0) u.interface = p[2];
    } else if (inControl && p[1] == 0x24 && p[2] == 2 && p[0] >= 8 && (p[4] | p[5] << 8) == 0x0201 && u.terminal < 0) {
      u.terminal = p[3];  // input terminal of camera type
    }
  }
  return u;
}

static IOReturn uvc_request(UVC u, int request, int selector, void *data, int length) {
  if (!u.dev || u.interface < 0 || u.terminal < 0) return kIOReturnNotFound;
  IOUSBDevRequest r = {
    .bmRequestType = request & 0x80 ? 0xA1 : 0x21, .bRequest = request,
    .wValue = selector << 8, .wIndex = u.terminal << 8 | u.interface, .wLength = length, .pData = data,
  };
  return (*u.dev)->DeviceRequest(u.dev, &r);
}

static long uvc_get(UVC u, int request, int selector, int length, IOReturn *err) {
  UInt8 b[4] = {0};
  *err = uvc_request(u, request, selector, b, length);
  return b[0] | b[1] << 8 | b[2] << 16 | (long)b[3] << 24;
}

static IOReturn uvc_set(UVC u, int selector, long value, int length) {
  UInt8 b[4] = {value & 0xff, value >> 8 & 0xff, value >> 16 & 0xff, value >> 24 & 0xff};
  return uvc_request(u, SET_CUR, selector, b, length);
}

// 0 = automatic. Otherwise manual exposure in 100 us units, with the frame rate held.
static void set_exposure(UVC u, long exposure) {
  // Setting it makes the camera skip about 90 ms of frames, so only when it isn't set already.
  IOReturn e, f;
  long mode = uvc_get(u, GET_CUR, CT_AE_MODE, 1, &e), now = uvc_get(u, GET_CUR, CT_EXPOSURE_TIME, 4, &f);
  if (e == kIOReturnSuccess && (exposure <= 0 ? mode != 1 : mode == 1 && f == kIOReturnSuccess && now == exposure)) return;
  if (exposure <= 0) {
    uvc_set(u, CT_AE_MODE, 8, 1);  // aperture priority: automatic exposure
    return;
  }
  IOReturn e1 = uvc_set(u, CT_AE_MODE, 1, 1), e2 = uvc_set(u, CT_AE_PRIORITY, 0, 1), e3 = uvc_set(u, CT_EXPOSURE_TIME, exposure, 4);
  (void)e2;
  if (e1 != kIOReturnSuccess || e3 != kIOReturnSuccess)
    fprintf(stderr, "Could not set the exposure (0x%x 0x%x). The camera is on automatic exposure.\n", e1, e3);
}

// ---- streaming --------------------------------------------------------------------------------------

@interface Writer : NSObject <AVCaptureVideoDataOutputSampleBufferDelegate>
@property NSMutableData *buf;
@end

@implementation Writer
- (void)captureOutput:(AVCaptureOutput *)o didOutputSampleBuffer:(CMSampleBufferRef)sb fromConnection:(AVCaptureConnection *)c {
  CVPixelBufferRef pb = CMSampleBufferGetImageBuffer(sb);
  if (!pb) return;
  CVPixelBufferLockBaseAddress(pb, kCVPixelBufferLock_ReadOnly);
  BOOL planar = CVPixelBufferIsPlanar(pb);
  uint32_t w = (uint32_t)(planar ? CVPixelBufferGetWidthOfPlane(pb, 0) : CVPixelBufferGetWidth(pb));
  uint32_t h = (uint32_t)(planar ? CVPixelBufferGetHeightOfPlane(pb, 0) : CVPixelBufferGetHeight(pb));
  size_t stride = planar ? CVPixelBufferGetBytesPerRowOfPlane(pb, 0) : CVPixelBufferGetBytesPerRow(pb);
  const uint8_t *src = planar ? CVPixelBufferGetBaseAddressOfPlane(pb, 0) : CVPixelBufferGetBaseAddress(pb);
  OSType fmt = CVPixelBufferGetPixelFormatType(pb);
  size_t n = 16 + (size_t)w * h;
  if (self.buf.length != n) self.buf = [NSMutableData dataWithLength:n];
  uint8_t *out = self.buf.mutableBytes;
  double t = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb));
  memcpy(out, &w, 4); memcpy(out + 4, &h, 4); memcpy(out + 8, &t, 8);
  if (planar) {
    for (uint32_t y = 0; y < h; y++) memcpy(out + 16 + (size_t)y * w, src + y * stride, w);
  } else {  // packed 4:2:2: luma is every other byte, second for 2vuy, first for yuvs
    int off = fmt == kCVPixelFormatType_422YpCbCr8 ? 1 : 0;
    for (uint32_t y = 0; y < h; y++)
      for (uint32_t x = 0; x < w; x++) out[16 + (size_t)y * w + x] = src[y * stride + 2 * x + off];
  }
  CVPixelBufferUnlockBaseAddress(pb, kCVPixelBufferLock_ReadOnly);
  for (size_t done = 0; done < n;) {
    ssize_t k = write(STDOUT_FILENO, out + done, n - done);
    if (k <= 0) exit(0);  // the reader went away
    done += k;
  }
}
@end

static AVCaptureDeviceFormat *pick(AVCaptureDevice *cam, int w, int h, double fps) {
  AVCaptureDeviceFormat *best = nil;
  double bestScore = -1e18;
  for (AVCaptureDeviceFormat *f in cam.formats) {
    CMVideoDimensions d = CMVideoFormatDescriptionGetDimensions(f.formatDescription);
    double maxRate = 0;
    for (AVFrameRateRange *r in f.videoSupportedFrameRateRanges) maxRate = MAX(maxRate, r.maxFrameRate);
    // The wanted size first, then reaching the wanted rate, then the fastest.
    double score = (w && (d.width != w || d.height != h) ? -1e9 : 0) + (fps && maxRate < fps - 0.5 ? -1e6 : 0) + maxRate;
    if (!w) score += d.width * d.height / 1e7;
    if (score > bestScore) bestScore = score, best = f;
  }
  return best;
}

static void stream(int index, int w, int h, double fps, long exposure) {
  AVCaptureDevice *cam = camera(index);
  NSError *err = nil;
  AVCaptureDeviceInput *input = [AVCaptureDeviceInput deviceInputWithDevice:cam error:&err];
  if (!input) fail([NSString stringWithFormat:@"Camera %d did not open: %@", index, err.localizedDescription]);
  AVCaptureSession *session = [AVCaptureSession new];
  [session addInput:input];
  AVCaptureVideoDataOutput *output = [AVCaptureVideoDataOutput new];
  output.videoSettings = @{(id)kCVPixelBufferPixelFormatTypeKey: @(kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange)};
  output.alwaysDiscardsLateVideoFrames = NO;
  Writer *writer = [Writer new];
  [output setSampleBufferDelegate:writer queue:dispatch_queue_create("frames", DISPATCH_QUEUE_SERIAL)];
  [session addOutput:output];

  AVCaptureDeviceFormat *format = pick(cam, w, h, fps);
  CMVideoDimensions d = CMVideoFormatDescriptionGetDimensions(format.formatDescription);
  if (w && (d.width != w || d.height != h)) {
    NSMutableArray *sizes = [NSMutableArray new];
    for (AVCaptureDeviceFormat *f in cam.formats) {
      CMVideoDimensions e = CMVideoFormatDescriptionGetDimensions(f.formatDescription);
      NSString *s = [NSString stringWithFormat:@"%dx%d", e.width, e.height];
      if (![sizes containsObject:s]) [sizes addObject:s];
    }
    fail([NSString stringWithFormat:@"Camera %d can't do %dx%d. It can do %@.", index, w, h, [sizes componentsJoinedByString:@", "]]);
  }
  AVFrameRateRange *rate = nil;
  for (AVFrameRateRange *r in format.videoSupportedFrameRateRanges)
    if (!rate || (fps ? fabs(r.maxFrameRate - fps) < fabs(rate.maxFrameRate - fps) : r.maxFrameRate > rate.maxFrameRate)) rate = r;
  if (fps && fabs(rate.maxFrameRate - fps) > 0.5) {
    NSMutableArray *rates = [NSMutableArray new];
    for (AVFrameRateRange *r in format.videoSupportedFrameRateRanges) [rates addObject:[NSString stringWithFormat:@"%.0f", r.maxFrameRate]];
    fprintf(stderr, "Camera %d can't run at %.0f fps at %dx%d; using %.0f (it can do %s).\n", index, fps, d.width, d.height,
            rate.maxFrameRate, [rates componentsJoinedByString:@", "].UTF8String);
  }
  if (![cam lockForConfiguration:&err]) fail([NSString stringWithFormat:@"Camera %d did not open: %@", index, err.localizedDescription]);
  cam.activeFormat = format;
  cam.activeVideoMinFrameDuration = rate.minFrameDuration;
  cam.activeVideoMaxFrameDuration = rate.minFrameDuration;
  [session startRunning];
  [cam unlockForConfiguration];

  // Starting the session can put the camera back on automatic exposure, so set it after, and again once it has settled.
  UVC u = uvc_open(cam);
  if (exposure > 0 && (!u.dev || u.terminal < 0)) fprintf(stderr, "Camera %d has no exposure setting here. It is on automatic exposure.\n", index);
  set_exposure(u, exposure);
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{ set_exposure(u, exposure); });
  // Stop when the reader closes our input (Python's end of the pipe) or goes away.
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    char c;
    while (read(STDIN_FILENO, &c, 1) > 0) {}
    exit(0);
  });
  dispatch_main();
}

static void report_uvc(int index) {
  UVC u = uvc_open(camera(index));
  IOReturn e = kIOReturnNotFound;
  long mode = uvc_get(u, GET_CUR, CT_AE_MODE, 1, &e);
  if (e != kIOReturnSuccess) {
    printf("{\"exposure\": false, \"error\": \"0x%x\", \"interface\": %d, \"terminal\": %d}\n", e, u.interface, u.terminal);
    return;
  }
  IOReturn e1, e2, e3;
  long now = uvc_get(u, GET_CUR, CT_EXPOSURE_TIME, 4, &e1), lo = uvc_get(u, GET_MIN, CT_EXPOSURE_TIME, 4, &e2),
       hi = uvc_get(u, GET_MAX, CT_EXPOSURE_TIME, 4, &e3);
  printf("{\"exposure\": true, \"auto_mode\": %ld, \"time\": %ld, \"min\": %ld, \"max\": %ld}\n", mode, now, lo, hi);
}

int main(int argc, const char **argv) {
  @autoreleasepool {
    signal(SIGPIPE, SIG_IGN);
    setvbuf(stdout, NULL, _IOLBF, 0);
    NSString *cmd = argc > 1 ? @(argv[1]) : @"";
    if ([cmd isEqual:@"list"]) {
      NSArray *all = cameras();
      for (NSUInteger i = 0; i < all.count; i++) {
        AVCaptureDevice *c = all[i];
        NSData *j = [NSJSONSerialization dataWithJSONObject:@{@"index": @(i), @"name": c.localizedName, @"id": c.uniqueID} options:0 error:nil];
        printf("%s\n", [[NSString alloc] initWithData:j encoding:NSUTF8StringEncoding].UTF8String);
      }
    } else if ([cmd isEqual:@"stream"] && argc == 7) {
      stream(atoi(argv[2]), atoi(argv[3]), atoi(argv[4]), atof(argv[5]), atol(argv[6]));
    } else if ([cmd isEqual:@"uvc"] && argc == 3) {
      report_uvc(atoi(argv[2]));
    } else {
      fail(@"usage: maccam list | stream INDEX WIDTH HEIGHT FPS EXPOSURE | uvc INDEX");
    }
  }
  return 0;
}
