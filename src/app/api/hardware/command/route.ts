import { NextResponse, type NextRequest } from "next/server";
import { validateThresholds } from "@/lib/control-logic";
import {
  getHardwareManager,
  HardwareOperationError,
} from "@/lib/server/hardware-manager";
import {
  attachOwnerSessionCookie,
  resolveOwnerSession,
} from "@/lib/server/session";
import type { EcoBreezeCommandInput } from "@/types/protocol";

function parseCommandInput(raw: unknown): {
  valid: boolean;
  command?: EcoBreezeCommandInput;
  error?: string;
} {
  if (typeof raw !== "object" || raw === null) {
    return { valid: false, error: "Invalid command payload." };
  }
  const obj = raw as Record<string, unknown>;

  switch (obj.type) {
    case "fan_power":
      if (typeof obj.motorOn !== "boolean") {
        return { valid: false, error: "motorOn boolean is required." };
      }
      return { valid: true, command: { type: "fan_power", motorOn: obj.motorOn } };

    case "pwm_command":
      if (
        typeof obj.commandedPwmPercent !== "number" ||
        !Number.isFinite(obj.commandedPwmPercent) ||
        obj.commandedPwmPercent < 0 ||
        obj.commandedPwmPercent > 100
      ) {
        return {
          valid: false,
          error: "commandedPwmPercent must be between 0 and 100.",
        };
      }
      return {
        valid: true,
        command: {
          type: "pwm_command",
          commandedPwmPercent: Math.round(obj.commandedPwmPercent),
        },
      };

    case "mode_command":
      if (obj.operatingMode !== "AUTO" && obj.operatingMode !== "MANUAL") {
        return {
          valid: false,
          error: "operatingMode must be AUTO or MANUAL.",
        };
      }
      return {
        valid: true,
        command: { type: "mode_command", operatingMode: obj.operatingMode },
      };

    case "threshold_update": {
      if (
        typeof obj.activationTempC !== "number" ||
        typeof obj.deactivationTempC !== "number"
      ) {
        return {
          valid: false,
          error: "activationTempC and deactivationTempC numbers are required.",
        };
      }
      const check = validateThresholds({
        activationTempC: obj.activationTempC,
        deactivationTempC: obj.deactivationTempC,
      });
      if (!check.valid) {
        return { valid: false, error: check.error };
      }
      return {
        valid: true,
        command: {
          type: "threshold_update",
          activationTempC: obj.activationTempC,
          deactivationTempC: obj.deactivationTempC,
        },
      };
    }

    default:
      return { valid: false, error: "Unsupported ECOBREEZE command type." };
  }
}

export async function POST(req: NextRequest) {
  const session = resolveOwnerSession(req);
  let body: { deviceId?: unknown; command?: unknown };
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

  const parsed = parseCommandInput(body.command);
  if (!parsed.valid || !parsed.command) {
    return attachOwnerSessionCookie(
      NextResponse.json({ error: parsed.error }, { status: 400 }),
      session
    );
  }

  try {
    const result = await getHardwareManager().sendCommand({
      callerSessionId: session.sessionId,
      deviceId: body.deviceId.trim(),
      command: parsed.command,
    });
    return attachOwnerSessionCookie(NextResponse.json(result), session);
  } catch (err) {
    const statusCode =
      err instanceof HardwareOperationError ? err.statusCode : 500;
    const message =
      err instanceof Error ? err.message : "Failed to dispatch ESP32 command.";
    const snapshot = await getHardwareManager().getStatus(session.sessionId);
    return attachOwnerSessionCookie(
      NextResponse.json({ error: message, snapshot }, { status: statusCode }),
      session
    );
  }
}
