import { NextResponse, type NextRequest } from "next/server";
import { getHardwareManager } from "@/lib/server/hardware-manager";

/**
 * Authenticated telemetry ingestion endpoint for Cloud MQTT-TLS bridge
 * or external ESP32-S2 push gateway.
 */
export async function POST(req: NextRequest) {
  const configuredToken = process.env.ESP32_GATEWAY_TOKEN?.trim();
  if (configuredToken) {
    const authHeader = req.headers.get("authorization") ?? "";
    const bearer = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";
    if (bearer !== configuredToken) {
      return NextResponse.json(
        { accepted: false, error: "Unauthorized gateway bearer token." },
        { status: 401 }
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { accepted: false, error: "Invalid telemetry JSON." },
      { status: 400 }
    );
  }

  const result = await getHardwareManager().ingestTelemetryPayload(body);
  return NextResponse.json(result, { status: result.accepted ? 200 : 422 });
}
