import { io, type Socket } from 'socket.io-client';
import { clientEnv } from '@/config/env';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(clientEnv.VITE_SOCKET_URL, {
      path: clientEnv.VITE_SOCKET_PATH,
      autoConnect: false,
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
};

export const connectSocket = (accessToken: string): Socket => {
  const currentSocket = getSocket();
  currentSocket.auth = { accessToken };
  if (!currentSocket.connected) currentSocket.connect();
  return currentSocket;
};

export const updateSocketAccessToken = (accessToken: string): void => {
  if (socket) socket.auth = { accessToken };
};

export const disconnectSocket = (): void => {
  if (socket?.connected) socket.disconnect();
};
