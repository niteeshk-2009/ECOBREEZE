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
  let body: { deviceId?: unknown; address?: unknown; authSecret?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return attachOwnerSessionCookie(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
      session
    );
  }

  if (typeof body?.deviceId !== "string" || body.deviceId.trim().length === 0) {
    return attachOwnerSessionCookie(
      NextResponse.json({ error: "deviceId is required." }, { status: 400 }),
      session
    );
  }

  try {
    const snapshot = await getHardwareManager().connectDevice({
      callerSessionId: session.sessionId,
      deviceId: body.deviceId.trim(),
      address:
        typeof body.address === "string" ? body.address.trim() : undefined,
      authSecret:
        typeof body.authSecret === "string" ? body.authSecret : undefined,
    });
    return attachOwnerSessionCookie(NextResponse.json(snapshot), session);
  } catch (err) {
    const statusCode =
      err instanceof HardwareOperationError ? err.statusCode : 500;
    const message =
      err instanceof Error ? err.message : "Failed to connect device.";
    const current = await getHardwareManager().getStatus(session.sessionId);
    return attachOwnerSessionCookie(
      NextResponse.json({ error: message, snapshot: current }, { status: statusCode }),
      session
    );
  }
}
