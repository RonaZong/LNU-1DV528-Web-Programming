import { WebSocketServer } from 'ws';

export function attachWebSocketServer(server) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });

  wss.on('connection', (socket) => {
    console.log('WebSocket client connected');
    socket.send(JSON.stringify({ type: 'connected' }));
    socket.on('close', () => console.log('WebSocket client disconnected'));
    socket.on('error', (error) => console.error('WebSocket error:', error.message));
  });

  return wss;
}
