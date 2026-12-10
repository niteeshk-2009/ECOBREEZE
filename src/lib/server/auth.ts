import crypto from "node:crypto";
import { ECOBREEZE_PROTOCOL_NAME, ECOBREEZE_PROTOCOL_VERSION } from "@/types/protocol";

export interface AuthChallengeResult {
  authenticated: boolean;
  reason?: string;
}

/**
 * Resolves the provisioning secret for a given ECOBREEZE deviceId.
 * Supports explicit user/operator token entry, ECOBREEZE_DEVICE_SECRETS JSON map,
 * or global ECOBREEZE_DEVICE_AUTH_SECRET in .env.local.
 */
export function resolveExpectedDeviceSecret(
  deviceId: string,
  explicitSecret?: string
): string | null {
  if (explicitSecret && explicitSecret.trim().length > 0) {
    return explicitSecret.trim();
  }

  const mapRaw = process.env.ECOBREEZE_DEVICE_SECRETS;
  if (mapRaw) {
    try {
      const parsed = JSON.parse(mapRaw) as Record<string, unknown>;
      const entry = parsed[deviceId];
      if (typeof entry === "string" && entry.trim().length > 0) {
        return entry.trim();
      }
    } catch {
      // Malformed JSON ignored safely
    }
  }

  if (
    process.env.ECOBREEZE_DEVICE_AUTH_SECRET &&
    process.env.ECOBREEZE_DEVICE_AUTH_SECRET.trim().length > 0
  ) {
    return process.env.ECOBREEZE_DEVICE_AUTH_SECRET.trim();
  }

  return null;
}

export function computeChallengeHmac(
  secret: string,
  deviceId: string,
  nonce: string,
  timestamp: string
): string {
  const canonical = `${ECOBREEZE_PROTOCOL_NAME}|${ECOBREEZE_PROTOCOL_VERSION}|${deviceId}|${nonce}|${timestamp}`;
  return crypto.createHmac("sha256", secret).update(canonical).digest("hex");
}

export function verifyChallengeHmac(params: {
  secret: string;
  deviceId: string;
  nonce: string;
  timestamp: string;
  signatureHex: string;
}): boolean {
  if (!/^[a-f0-9]{64}$/i.test(params.signatureHex)) {
    return false;
  }
  const expected = computeChallengeHmac(
    params.secret,
    params.deviceId,
    params.nonce,
    params.timestamp
  );
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(params.signatureHex.toLowerCase(), "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Executes challenge-response device authentication against an ECOBREEZE Wi-Fi endpoint.
 */
export async function authenticateHttpDevice(params: {
  baseUrl: string;
  deviceId: string;
  explicitSecret?: string;
}): Promise<AuthChallengeResult> {
  const secret = resolveExpectedDeviceSecret(
    params.deviceId,
    params.explicitSecret
  );
  if (!secret) {
    return {
      authenticated: false,
      reason:
        "No ECOBREEZE device auth secret provided or configured (set ECOBREEZE_DEVICE_AUTH_SECRET or enter the device pairing token).",
    };
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const timestamp = new Date().toISOString();

  let res: Response;
  try {
    res = await fetch(`${params.baseUrl}/api/ecobreeze/v1/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        protocol: ECOBREEZE_PROTOCOL_NAME,
        protocolVersion: ECOBREEZE_PROTOCOL_VERSION,
        type: "authentication",
        deviceId: params.deviceId,
        messageId: `auth-${nonce.slice(0, 8)}`,
        timestamp,
        nonce,
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch (err) {
    return {
      authenticated: false,
      reason:
        err instanceof Error
          ? `Authentication request failed: ${err.message}`
          : "Authentication request failed.",
    };
  }

  if (!res.ok) {
    return {
      authenticated: false,
      reason: `Device authentication rejected (HTTP ${res.status}).`,
    };
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return {
      authenticated: false,
      reason: "Invalid JSON response from device authentication endpoint.",
    };
  }

  if (typeof body !== "object" || body === null) {
    return { authenticated: false, reason: "Malformed authentication payload." };
  }

  const record = body as Record<string, unknown>;
  if (
    record.protocol !== ECOBREEZE_PROTOCOL_NAME ||
    record.protocolVersion !== ECOBREEZE_PROTOCOL_VERSION ||
    record.type !== "authentication" ||
    record.deviceId !== params.deviceId ||
    record.nonce !== nonce ||
    typeof record.signature !== "string"
  ) {
    return {
      authenticated: false,
      reason:
        "Device failed ECOBREEZE authentication response validation.",
    };
  }

  const validSig = verifyChallengeHmac({
    secret,
    deviceId: params.deviceId,
    nonce,
    timestamp,
    signatureHex: record.signature,
  });

  if (!validSig) {
    return {
      authenticated: false,
      reason:
        "HMAC-SHA256 device authentication failed: invalid pairing token or unauthorized device.",
    };
  }

  return { authenticated: true };
}
