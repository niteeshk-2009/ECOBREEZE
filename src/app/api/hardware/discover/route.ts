import { NextResponse, type NextRequest } from "next/server";
import { getHardwareManager } from "@/lib/server/hardware-manager";
import {
  attachOwnerSessionCookie,
  resolveOwnerSession,
} from "@/lib/server/session";

export async function POST(req: NextRequest) {
  const session = resolveOwnerSession(req);
  let manualAddress: string | undefined;
  try {
    const body = (await req.json()) as { manualAddress?: unknown };
    if (typeof body?.manualAddress === "string") {
      manualAddress = body.manualAddress;
    }
  } catch {
    // Empty body indicates standard _ecobreeze._tcp mDNS discovery
  }

  const snapshot = await getHardwareManager().discoverDevices(
    session.sessionId,
    manualAddress
  );
  return attachOwnerSessionCookie(NextResponse.json(snapshot), session);
}
