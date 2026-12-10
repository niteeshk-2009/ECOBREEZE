import { NextResponse, type NextRequest } from "next/server";
import {
  getHardwareManager,
  HardwareOperationError,
} from "@/lib/server/hardware-manager";
import {
  attachOwnerSessionCookie,
  resolveOwnerSession,
} from "@/lib/server/session";

export async function POST(req: NextRequest) {
  const session = resolveOwnerSession(req);
  let deviceId: string | undefined;

  try {
    const body = (await req.json()) as { deviceId?: unknown };
    if (typeof body?.deviceId === "string") deviceId = body.deviceId.trim();
  } catch {
    // Optional body
  }

  try {
    const snapshot = await getHardwareManager().reconnectDevice({
      callerSessionId: session.sessionId,
      deviceId,
    });
    return attachOwnerSessionCookie(NextResponse.json(snapshot), session);
  } catch (err) {
    const statusCode =
      err instanceof HardwareOperationError ? err.statusCode : 500;
    const message =
      err instanceof Error ? err.message : "Failed to reconnect device.";
    const current = await getHardwareManager().getStatus(session.sessionId);
    return attachOwnerSessionCookie(
      NextResponse.json({ error: message, snapshot: current }, { status: statusCode }),
      session
    );
  }
}
