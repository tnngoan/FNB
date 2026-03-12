"use client";

import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;
let initialized = false;

async function initSocket(): Promise<Socket> {
  if (!initialized) {
    // Initialize the socket server
    await fetch("/api/socketio");
    initialized = true;
  }
  if (!socket) {
    socket = io({
      path: "/api/socketio",
      addTrailingSlash: false,
    });
  }
  return socket;
}

export function useSocket(tenantId: string | null, handlers?: Record<string, (data: any) => void>) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!tenantId) return;

    let s: Socket;
    let cancelled = false;

    initSocket().then((sock) => {
      if (cancelled) return;
      s = sock;

      s.on("connect", () => {
        s.emit("join-tenant", tenantId);
      });

      if (s.connected) {
        s.emit("join-tenant", tenantId);
      }

      const currentHandlers = handlersRef.current;
      if (currentHandlers) {
        Object.entries(currentHandlers).forEach(([event, handler]) => {
          s.on(event, handler);
        });
      }
    });

    return () => {
      cancelled = true;
      if (s) {
        s.emit("leave-tenant", tenantId);
        const currentHandlers = handlersRef.current;
        if (currentHandlers) {
          Object.entries(currentHandlers).forEach(([event, handler]) => {
            s.off(event, handler);
          });
        }
      }
    };
  }, [tenantId]);

  const emit = useCallback((event: string, data: any) => {
    if (socket) socket.emit(event, data);
  }, []);

  return { emit };
}
