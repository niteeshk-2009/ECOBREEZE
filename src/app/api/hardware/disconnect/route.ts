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
  let reason: string | undefined;

  try {
    const body = (await req.json()) as {
      deviceId?: unknown;
      reason?: unknown;
    };
    if (typeof body?.deviceId === "string") deviceId = body.deviceId.trim();
    if (typeof body?.reason === "string") reason = body.reason.trim();
  } catch {
    // Allow empty body to disconnect active locked device
  }

  try {
    const snapshot = await getHardwareManager().disconnectDevice({
      callerSessionId: session.sessionId,
      deviceId,
      reason,
    });
    return attachOwnerSessionCookie(NextResponse.json(snapshot), session);
  } catch (err) {
    const statusCode =
      err instanceof HardwareOperationError ? err.statusCode : 500;
    const message =
      err instanceof Error ? err.message : "Failed to disconnect device.";
    return attachOwnerSessionCookie(
      NextResponse.json({ error: message }, { status: statusCode }),
      session
    );
  }
}
