import { io, type Socket } from 'socket.io-client';
import { getServerBaseUrl } from './api';

let socketInstance: Socket | null = null;
let currentToken = '';

export function connectGameSocket(token: string): Socket {
  if (socketInstance && currentToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  currentToken = token;
  const baseUrl = getServerBaseUrl();

  socketInstance = io(baseUrl || window.location.origin, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
  });

  return socketInstance;
}

export function getGameSocket(): Socket | null {
  return socketInstance;
}

export function disconnectGameSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  currentToken = '';
}
