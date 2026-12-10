import dgram from "node:dgram";
import { validateDeviceIdentity } from "@/lib/protocol";
import {
  ECOBREEZE_MDNS_SERVICE,
  type DiscoveryRejectionNotice,
  type VerifiedEcoBreezeDevice,
} from "@/types/protocol";

export interface MdnsCandidate {
  host: string;
  port: number;
  txt: Record<string, string>;
}

/**
 * Encodes a domain name like "_ecobreeze._tcp.local" into DNS wire labels.
 */
function encodeDnsName(name: string): Buffer {
  const parts = name
    .split(".")
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: Buffer[] = [];
  for (const part of parts) {
    const buf = Buffer.from(part, "utf8");
    chunks.push(Buffer.from([buf.length]), buf);
  }
  chunks.push(Buffer.from([0]));
  return Buffer.concat(chunks);
}

/**
 * Builds a DNS-SD PTR query packet for "_ecobreeze._tcp.local".
 */
function buildMdnsPtrQuery(serviceName: string): Buffer {
  const header = Buffer.from([
    0x00, 0x00, // Transaction ID
    0x00, 0x00, // Standard Query flags
    0x00, 0x01, // QDCOUNT = 1
    0x00, 0x00, // ANCOUNT = 0
    0x00, 0x00, // NSCOUNT = 0
    0x00, 0x00, // ARCOUNT = 0
  ]);
  const qname = encodeDnsName(serviceName);
  const qtypeAndClass = Buffer.from([
    0x00, 0x0c, // QTYPE = PTR (12)
    0x00, 0x01, // QCLASS = IN (1)
  ]);
  return Buffer.concat([header, qname, qtypeAndClass]);
}

function readDnsName(
  buf: Buffer,
  offset: number,
  depth = 0
): { name: string; nextOffset: number } {
  if (depth > 10 || offset >= buf.length) {
    return { name: "", nextOffset: offset + 1 };
  }
  const labels: string[] = [];
  let pos = offset;
  let jumped = false;
  let afterJumpOffset = offset;

  while (pos < buf.length) {
    const len = buf[pos];
    if (len === 0) {
      pos += 1;
      break;
    }
    if ((len & 0xc0) === 0xc0) {
      if (pos + 1 >= buf.length) break;
      const pointer = ((len & 0x3f) << 8) | buf[pos + 1];
      if (!jumped) {
        afterJumpOffset = pos + 2;
        jumped = true;
      }
      const target = readDnsName(buf, pointer, depth + 1);
      if (target.name) labels.push(target.name);
      pos = afterJumpOffset;
      break;
    }
    pos += 1;
    if (pos + len > buf.length) break;
    labels.push(buf.subarray(pos, pos + len).toString("utf8"));
    pos += len;
  }

  return {
    name: labels.join("."),
    nextOffset: jumped ? afterJumpOffset : pos,
  };
}

function parseTxtRecords(rdata: Buffer): Record<string, string> {
  const result: Record<string, string> = {};
  let pos = 0;
  while (pos < rdata.length) {
    const len = rdata[pos];
    pos += 1;
    if (len === 0 || pos + len > rdata.length) break;
    const entry = rdata.subarray(pos, pos + len).toString("utf8");
    const eqIdx = entry.indexOf("=");
    if (eqIdx > 0) {
      result[entry.slice(0, eqIdx).trim()] = entry.slice(eqIdx + 1).trim();
    }
    pos += len;
  }
  return result;
}

function parseMdnsResponse(
  packet: Buffer,
  remoteIp: string
): MdnsCandidate | null {
  if (packet.length < 12) return null;
  const flags = packet.readUInt16BE(2);
  if ((flags & 0x8000) === 0) return null; // Not a response

  const qdCount = packet.readUInt16BE(4);
  const anCount = packet.readUInt16BE(6);
  const nsCount = packet.readUInt16BE(8);
  const arCount = packet.readUInt16BE(10);

  let offset = 12;
  for (let i = 0; i < qdCount; i += 1) {
    const q = readDnsName(packet, offset);
    offset = q.nextOffset + 4;
  }

  const totalRr = anCount + nsCount + arCount;
  let port = 8080;
  let hostIp = remoteIp;
  let txt: Record<string, string> = {};
  let matchedEcoBreezeService = false;

  for (let i = 0; i < totalRr; i += 1) {
    if (offset + 10 > packet.length) break;
    const rrName = readDnsName(packet, offset);
    offset = rrName.nextOffset;
    if (offset + 10 > packet.length) break;

    const rrType = packet.readUInt16BE(offset);
    const rdLength = packet.readUInt16BE(offset + 8);
    const rdataStart = offset + 10;
    const rdataEnd = rdataStart + rdLength;
    if (rdataEnd > packet.length) break;
    const rdata = packet.subarray(rdataStart, rdataEnd);

    if (
      rrName.name.toLowerCase().includes("_ecobreeze._tcp") ||
      rrType === 12
    ) {
      if (rrType === 12) {
        const ptr = readDnsName(packet, rdataStart).name.toLowerCase();
        if (ptr.includes("_ecobreeze._tcp")) {
          matchedEcoBreezeService = true;
        }
      } else {
        matchedEcoBreezeService = true;
      }
    }

    if (rrType === 33 && rdLength >= 6) {
      // SRV
      port = rdata.readUInt16BE(4);
      if (rrName.name.toLowerCase().includes("_ecobreeze._tcp")) {
        matchedEcoBreezeService = true;
      }
    } else if (rrType === 16) {
      // TXT
      const parsed = parseTxtRecords(rdata);
      txt = { ...txt, ...parsed };
      if (parsed.protocol === "ECOBREEZE") {
        matchedEcoBreezeService = true;
      }
    } else if (rrType === 1 && rdLength === 4) {
      // A
      hostIp = `${rdata[0]}.${rdata[1]}.${rdata[2]}.${rdata[3]}`;
    }

    offset = rdataEnd;
  }

  if (!matchedEcoBreezeService || txt.protocol !== "ECOBREEZE") {
    return null;
  }

  return { host: hostIp, port, txt };
}

/**
 * Broadcasts an mDNS PTR query for `_ecobreeze._tcp.local` and returns
 * candidate endpoints claiming protocol=ECOBREEZE before HTTP handshake verification.
 */
export async function queryEcoBreezeMdns(
  timeoutMs = 1100
): Promise<MdnsCandidate[]> {
  return new Promise((resolve) => {
    const candidates = new Map<string, MdnsCandidate>();
    let closed = false;
    let socket: dgram.Socket | null = null;

    const finish = () => {
      if (closed) return;
      closed = true;
      if (socket) {
        try {
          socket.close();
        } catch {
          // Ignore socket close error
        }
      }
      resolve(Array.from(candidates.values()));
    };

    try {
      socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
      const query = buildMdnsPtrQuery(ECOBREEZE_MDNS_SERVICE);

      socket.on("error", () => finish());
      socket.on("message", (msg, rinfo) => {
        const parsed = parseMdnsResponse(msg, rinfo.address);
        if (parsed) {
          candidates.set(`${parsed.host}:${parsed.port}`, parsed);
        }
      });

      socket.bind(0, () => {
        try {
          socket?.setMulticastTTL(255);
          socket?.send(query, 0, query.length, 5353, "224.0.0.251", () => {
            // Query dispatched
          });
        } catch {
          finish();
        }
      });

      setTimeout(finish, timeoutMs);
    } catch {
      finish();
    }
  });
}

export function normalizeDeviceBaseUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const withScheme =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `http://${trimmed}`;

  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    if (!url.hostname) return null;
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

export interface ProbeDeviceResult {
  compatible: boolean;
  device?: VerifiedEcoBreezeDevice;
  rejection?: DiscoveryRejectionNotice;
}

/**
 * Strictly verifies whether a target HTTP address implements the official ECOBREEZE protocol.
 * Rejects phones, laptops, TVs, printers, routers, or arbitrary ESP32 HTTP endpoints.
 */
export async function probeEcoBreezeHttpDevice(
  rawAddress: string,
  verifiedBy: "mdns" | "manual_address"
): Promise<ProbeDeviceResult> {
  const nowIso = new Date().toISOString();
  const baseUrl = normalizeDeviceBaseUrl(rawAddress);
  if (!baseUrl) {
    return {
      compatible: false,
      rejection: {
        address: rawAddress,
        reason: "Invalid device IP/hostname or HTTP URL format.",
        timestamp: nowIso,
      },
    };
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/ecobreeze/v1/identity`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2200),
    });
  } catch (err) {
    return {
      compatible: false,
      rejection: {
        address: baseUrl,
        reason:
          err instanceof Error
            ? `Unreachable ECOBREEZE endpoint (${err.message})`
            : "ECOBREEZE identity endpoint unreachable.",
        timestamp: nowIso,
      },
    };
  }

  if (!res.ok) {
    return {
      compatible: false,
      rejection: {
        address: baseUrl,
        reason: `Rejected non-ECOBREEZE endpoint (HTTP ${res.status}).`,
        timestamp: nowIso,
      },
    };
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    return {
      compatible: false,
      rejection: {
        address: baseUrl,
        reason: "Rejected endpoint: response was not valid ECOBREEZE JSON.",
        timestamp: nowIso,
      },
    };
  }

  const check = validateDeviceIdentity(payload);
  if (!check.valid || !check.data) {
    return {
      compatible: false,
      rejection: {
        address: baseUrl,
        reason: check.reason ?? "Incompatible device identity.",
        timestamp: nowIso,
      },
    };
  }

  const url = new URL(baseUrl);
  const port = url.port
    ? Number.parseInt(url.port, 10)
    : url.protocol === "https:"
      ? 443
      : 80;

  return {
    compatible: true,
    device: {
      ...check.data,
      transport: "local_wifi_http",
      address: baseUrl,
      port,
      rssiDbm:
        typeof (payload as Record<string, unknown>).rssiDbm === "number"
          ? ((payload as Record<string, unknown>).rssiDbm as number)
          : null,
      discoveredAt: nowIso,
      lastVerifiedAt: nowIso,
      verifiedBy,
    },
  };
}

/**
 * Queries an optional persistent MQTT-over-TLS IoT bridge (ECOBREEZE_MQTT_BRIDGE_URL)
 * for authenticated cloud-connected ECOBREEZE devices. Never fabricates devices.
 */
export async function discoverCloudMqttDevices(): Promise<{
  devices: VerifiedEcoBreezeDevice[];
  rejections: DiscoveryRejectionNotice[];
}> {
  const bridgeUrl = process.env.ECOBREEZE_MQTT_BRIDGE_URL?.trim();
  if (!bridgeUrl) {
    return { devices: [], rejections: [] };
  }

  const normalized = normalizeDeviceBaseUrl(bridgeUrl);
  if (!normalized) {
    return {
      devices: [],
      rejections: [
        {
          address: bridgeUrl,
          reason: "Invalid ECOBREEZE_MQTT_BRIDGE_URL configuration.",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (process.env.ESP32_GATEWAY_TOKEN) {
      headers.Authorization = `Bearer ${process.env.ESP32_GATEWAY_TOKEN}`;
    }

    const res = await fetch(`${normalized}/devices`, {
      headers,
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) {
      return {
        devices: [],
        rejections: [
          {
            address: normalized,
            reason: `Cloud MQTT bridge returned HTTP ${res.status}.`,
            timestamp: new Date().toISOString(),
          },
        ],
      };
    }

    const body = (await res.json()) as { devices?: unknown[] };
    const list = Array.isArray(body?.devices) ? body.devices : [];
    const verified: VerifiedEcoBreezeDevice[] = [];
    const rejections: DiscoveryRejectionNotice[] = [];
    const nowIso = new Date().toISOString();

    for (const item of list) {
      const check = validateDeviceIdentity(item);
      if (check.valid && check.data) {
        verified.push({
          ...check.data,
          transport: "cloud_mqtt_tls",
          address: normalized,
          mqttTopicPrefix: `ecobreeze/v1/devices/${check.data.deviceId}`,
          rssiDbm: null,
          discoveredAt: nowIso,
          lastVerifiedAt: nowIso,
          verifiedBy: "mqtt_broker",
        });
      } else {
        rejections.push({
          address: normalized,
          reason: check.reason ?? "Rejected unverified MQTT device.",
          timestamp: nowIso,
        });
      }
    }

    return { devices: verified, rejections };
  } catch (err) {
    return {
      devices: [],
      rejections: [
        {
          address: normalized,
          reason:
            err instanceof Error
              ? `Cloud MQTT bridge unreachable (${err.message})`
              : "Cloud MQTT bridge unreachable.",
          timestamp: new Date().toISOString(),
        },
      ],
    };
  }
}
