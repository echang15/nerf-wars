import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from '../../game/net.js';

class FakeSocket {
  static made = [];
  constructor(url) { this.url = url; FakeSocket.made.push(this); setTimeout(() => this.onopen?.(), 0); }
  close() { this.onclose?.(); }
  send() {}
  receive(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
}

test('hits reach onHit, and a dropped connection comes back after 2 s', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  FakeSocket.made = [];
  const hits = [], status = [], screens = [];
  connect({ url: 'ws://x/ws', WebSocketImpl: FakeSocket, onHit: (h) => hits.push(h), onScreen: (s) => screens.push(s), onStatus: (s) => status.push(s) });
  mock.timers.tick(1);
  assert.deepEqual(status, ['online']);
  FakeSocket.made[0].receive({ type: 'hit', id: 1, x: 0.5, y: 1.2, age: 0.02 });
  FakeSocket.made[0].receive({ type: 'screen', screen: null });
  assert.deepEqual(hits, [{ x: 0.5, y: 1.2, age: 0.02 }]);
  assert.deepEqual(screens, [null]);
  FakeSocket.made[0].close();
  assert.deepEqual(status, ['online', 'offline']);
  mock.timers.tick(1999);
  assert.equal(FakeSocket.made.length, 1);
  mock.timers.tick(2);
  assert.equal(FakeSocket.made.length, 2);
  mock.timers.reset();
});

test('a closed connection stays closed', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  FakeSocket.made = [];
  const c = connect({ url: 'ws://x/ws', WebSocketImpl: FakeSocket, onHit() {}, onStatus() {} });
  c.close();
  mock.timers.tick(5000);
  assert.equal(FakeSocket.made.length, 1);
  mock.timers.reset();
});

test('camera status reaches onCamera', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  FakeSocket.made = [];
  const seen = [];
  connect({ url: 'ws://x/ws', WebSocketImpl: FakeSocket, onHit() {}, onCamera: (c) => seen.push(c) });
  FakeSocket.made[0].receive({ type: 'camera', online: false });
  FakeSocket.made[0].receive({ type: 'hello', source: 'cameras', camera: true });
  assert.deepEqual(seen, [false, true]);
  mock.timers.reset();
});
