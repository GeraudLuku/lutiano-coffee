import { io, type Socket } from "socket.io-client";
import { useEffect, useRef } from "react";

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) socket = io({ path: "/socket.io", withCredentials: true, autoConnect: true });
  return socket;
}

/**
 * Subscribes to real-time changes for a project. The handler should refetch state:
 * the browser is never the source of truth for messages or webhook events.
 */
export function useProjectRealtime(projectId: string | undefined, onChange: () => void) {
  const handler = useRef(onChange);
  handler.current = onChange;
  useEffect(() => {
    if (!projectId) return;
    const s = getSocket();
    const join = () => s.emit("subscribe", projectId);
    const fire = () => handler.current();
    const events = ["message.created", "message.updated", "conversation.updated", "webhook.updated", "api_log.created", "project.updated"];
    if (s.connected) join();
    s.on("connect", join);
    events.forEach((e) => s.on(e, fire));
    return () => {
      s.off("connect", join);
      events.forEach((e) => s.off(e, fire));
      s.emit("unsubscribe", projectId);
    };
  }, [projectId]);
}
