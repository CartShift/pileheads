import { createServer } from 'node:http';
import realtime from '../../scripts/realtime-hub.cjs';

// Ordinary HTTP probes and rejected WebSocket upgrades do not need the
// authoritative room engine. Load it only when the hub receives an authentication
// attempt or subsequent protocol operation; all operations still use the same singleton room API.
let roomApiPromise;
function getRoomApi() {
  return roomApiPromise ??= import('../pilehead.js').then(module => module.default);
}
const roomApi = {
  async realtimeAuth(...args) { return (await getRoomApi()).realtimeAuth(...args); },
  async realtimeSnapshots(...args) { return (await getRoomApi()).realtimeSnapshots(...args); },
  async realtimeReact(...args) { return (await getRoomApi()).realtimeReact(...args); }
};

// Vercel owns the listener and invocation lifecycle. The same hub is used
// by Render; Neon-backed reconciliation propagates revisions and reactions
// across function instances without sharing private hands over the socket.
const server = createServer((_req, res) => {
  res.writeHead(426, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Upgrade': 'websocket'
  });
  res.end(JSON.stringify({ ok: false, error: 'websocket_required' }));
});
const hub = realtime.attachRealtime(server, roomApi);
server.once('close', () => hub.shutdown());
export default server;
