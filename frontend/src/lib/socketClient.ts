import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL, getAuthToken } from './apiClient';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(API_BASE_URL || undefined, {
      path: '/socket.io',
      autoConnect: true,
      transports: ['websocket', 'polling'],
      withCredentials: Boolean(API_BASE_URL),
      auth: {
        token: getAuthToken() ?? undefined,
      },
    });
  }
  return socketInstance;
}

export function refreshSocketAuth(token: string | null): void {
  const socket = getSocket();
  socket.auth = { token: token ?? undefined };
  if (socket.connected) {
    socket.emit('auth:refresh', token);
  } else {
    socket.connect();
  }
}
