import type { Server as IOServer } from "socket.io";

/**
 * Real-time updates for the browser. Clients join `project:<id>` rooms only
 * after the server has checked their access (see the socket handshake in server.ts).
 * The browser is never the source of truth: on reconnect it refetches state.
 */
export type RealtimeEvent =
  | "message.created"
  | "message.updated"
  | "conversation.updated"
  | "webhook.updated"
  | "api_log.created"
  | "project.updated";

export type Realtime = {
  emit(projectId: string, event: RealtimeEvent, data?: unknown): void;
};

export function createRealtime(io?: IOServer): Realtime {
  return {
    emit(projectId, event, data) {
      io?.to(`project:${projectId}`).emit(event, { projectId, ...(data as object | undefined) });
    },
  };
}
