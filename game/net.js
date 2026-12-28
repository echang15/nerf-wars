// The connection to the camera server: dart hits and picture line-up changes. Comes back by itself if it drops.
export function connect({ url, WebSocketImpl = globalThis.WebSocket, onHit, onScreen = () => {}, onStatus = () => {}, onCamera = () => {}, retryMs = 2000 }) {
  let socket = null, closed = false, timer = null;
  const open = () => {
    socket = new WebSocketImpl(url);
    socket.onopen = () => onStatus('online');
    socket.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'hit') onHit({ x: m.x, y: m.y, age: m.age ?? 0 });
      else if (m.type === 'screen') onScreen(m.screen);
      else if (m.type === 'camera') onCamera(m.online);
      else if (m.type === 'hello' && m.camera !== undefined) onCamera(m.camera);
    };
    socket.onclose = () => {
      if (closed) return;
      onStatus('offline');
      timer = setTimeout(open, retryMs);
    };
  };
  open();
  return { close() { closed = true; clearTimeout(timer); socket?.close(); } };
}
