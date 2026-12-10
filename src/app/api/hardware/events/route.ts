import type { NextRequest } from "next/server";
import { getHardwareManager } from "@/lib/server/hardware-manager";
import { resolveOwnerSession } from "@/lib/server/session";

export async function GET(req: NextRequest) {
  const session = resolveOwnerSession(req);
  const manager = getHardwareManager();
  const encoder = new TextEncoder();

  let cleanupSub: (() => void) | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendSnapshot = (data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: snapshot\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      const initial = await manager.getStatus(session.sessionId);
      sendSnapshot(initial);

      cleanupSub = manager.subscribe((snapshot) => {
        sendSnapshot(snapshot);
      }, session.sessionId);

      keepaliveTimer = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream closed
        }
      }, 15000);
    },
    cancel() {
      if (keepaliveTimer) clearInterval(keepaliveTimer);
      if (cleanupSub) cleanupSub();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
