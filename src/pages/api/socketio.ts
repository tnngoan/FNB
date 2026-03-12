import { NextApiRequest } from "next";
import { Server as SocketIOServer } from "socket.io";
import type { NextApiResponse } from "next";

type NextApiResponseWithSocket = NextApiResponse & {
  socket: any;
};

export default function handler(req: NextApiRequest, res: NextApiResponseWithSocket) {
  if (!res.socket.server.io) {
    console.log("[Socket.io] Initializing server...");
    const io = new SocketIOServer(res.socket.server, {
      path: "/api/socketio",
      addTrailingSlash: false,
      cors: { origin: "*" },
    });

    io.on("connection", (socket) => {
      console.log(`[Socket.io] Client connected: ${socket.id}`);

      socket.on("join-tenant", (tenantId: string) => {
        socket.join(`tenant:${tenantId}:orders`);
      });

      socket.on("leave-tenant", (tenantId: string) => {
        socket.leave(`tenant:${tenantId}:orders`);
      });

      socket.on("disconnect", () => {
        console.log(`[Socket.io] Client disconnected: ${socket.id}`);
      });
    });

    res.socket.server.io = io;
    (global as any).io = io;
  }

  res.end();
}
