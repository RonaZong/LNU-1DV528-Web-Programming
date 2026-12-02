import { WebSocketServer } from 'ws';

export function attachWebSocketServer(server, authorizeUpgrade) {
  const wss = new WebSocketServer({ noServer: true, path: '/ws', maxPayload: 16384 });

  server.on('upgrade', (request, connection, head) => {
    if (request.url !== '/ws') {
      connection.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      return;
    }

    const { allowed, session } = authorizeUpgrade(request);
    if (!allowed) {
      connection.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      return;
    }

    wss.handleUpgrade(request, connection, head, (socket) => {
      if (session) {
        session.sockets.add(socket);
        socket.on('close', () => session.sockets.delete(socket));
      }
      wss.emit('connection', socket);
    });
  });

  wss.on('connection', (socket) => {
    console.log('WebSocket client connected');
    socket.send(JSON.stringify({ type: 'connected' }));
    socket.on('close', () => console.log('WebSocket client disconnected'));
    socket.on('error', (error) => console.error('WebSocket error:', error.message));
  });

  return wss;
}
