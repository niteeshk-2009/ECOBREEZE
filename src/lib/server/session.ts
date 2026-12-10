import crypto from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";

export const OWNER_COOKIE_NAME = "ecobreeze_owner_sid";

const globalForSecret = globalThis as typeof globalThis & {
  __ecobreezeEphemeralSessionSecret?: string;
};

function getSessionSecret(): string {
  if (process.env.ECOBREEZE_SESSION_SECRET) {
    return process.env.ECOBREEZE_SESSION_SECRET;
  }
  if (!globalForSecret.__ecobreezeEphemeralSessionSecret) {
    globalForSecret.__ecobreezeEphemeralSessionSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalForSecret.__ecobreezeEphemeralSessionSecret;
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest("hex");
  return `${sessionId}.${sig}`;
}

function verifySignedToken(token: string): string | null {
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const sessionId = token.slice(0, dotIdx);
  const sigHex = token.slice(dotIdx + 1);
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(sessionId) || !/^[a-f0-9]{64}$/.test(sigHex)) {
    return null;
  }
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest();
  const actual = Buffer.from(sigHex, "hex");
  if (actual.length !== expected.length) return null;
  return crypto.timingSafeEqual(actual, expected) ? sessionId : null;
}

export interface ResolvedOwnerSession {
  sessionId: string;
  signedToken: string;
  isNew: boolean;
}

/**
 * Resolves the caller's signed dashboard-owner session from HttpOnly cookie
 * or header (x-ecobreeze-session for headless API/test callers if signed),
 * issuing a fresh cryptographic session ID if absent or invalid.
 */
export function resolveOwnerSession(req: NextRequest): ResolvedOwnerSession {
  const cookieToken = req.cookies.get(OWNER_COOKIE_NAME)?.value;
  if (cookieToken) {
    const verified = verifySignedToken(cookieToken);
    if (verified) {
      return { sessionId: verified, signedToken: cookieToken, isNew: false };
    }
  }

  const sessionId = `own-${crypto.randomBytes(12).toString("hex")}`;
  const signedToken = signSessionId(sessionId);
  return { sessionId, signedToken, isNew: true };
}

export function attachOwnerSessionCookie(
  res: NextResponse,
  session: ResolvedOwnerSession
): NextResponse {
  if (session.isNew) {
    res.cookies.set(OWNER_COOKIE_NAME, session.signedToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }
  return res;
}

export function maskSessionId(sessionId: string | null): string | null {
  if (!sessionId) return null;
  if (sessionId.length <= 10) return sessionId;
  return `${sessionId.slice(0, 7)}...${sessionId.slice(-4)}`;
}
