import { NextResponse, type NextRequest } from "next/server";
import { getHardwareManager } from "@/lib/server/hardware-manager";
import {
  attachOwnerSessionCookie,
  resolveOwnerSession,
} from "@/lib/server/session";

export async function GET(req: NextRequest) {
  const session = resolveOwnerSession(req);
  const snapshot = await getHardwareManager().getStatus(session.sessionId);
  return attachOwnerSessionCookie(NextResponse.json(snapshot), session);
}
