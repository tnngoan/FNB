import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer) {
  if (io) return io;

  io = new SocketIOServer(httpServer, {
    path: "/api/socketio",
    addTrailingSlash: false,
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    socket.on("join-tenant", (tenantId: string) => {
      socket.join(`tenant:${tenantId}:orders`);
      console.log(`[Socket.io] ${socket.id} joined tenant:${tenantId}:orders`);
    });

    socket.on("leave-tenant", (tenantId: string) => {
      socket.leave(`tenant:${tenantId}:orders`);
    });

    socket.on("disconnect", () => {
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitOrderEvent(tenantId: string, event: string, data: any) {
  if (io) {
    io.to(`tenant:${tenantId}:orders`).emit(event, data);
  }
}
