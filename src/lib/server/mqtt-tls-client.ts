import crypto from "node:crypto";
import tls from "node:tls";

export interface MqttTlsConfig {
  brokerUrl: string;
  username?: string;
  password?: string;
  caCertPem?: string;
}

export function isCloudMqttBrokerConfigured(): boolean {
  return Boolean(
    process.env.ECOBREEZE_MQTT_BRIDGE_URL?.trim() ||
      process.env.MQTT_BROKER_URL?.trim()
  );
}

export function getMqttTopicPaths(deviceId: string) {
  const base = `ecobreeze/v1/devices/${deviceId}`;
  return {
    identity: `${base}/identity`,
    telemetry: `${base}/telemetry`,
    commands: `${base}/commands`,
    ack: `${base}/ack`,
    heartbeat: `${base}/heartbeat`,
    errors: `${base}/errors`,
  };
}

function encodeUtf8String(value: string): Buffer {
  const strBuf = Buffer.from(value, "utf8");
  const len = Buffer.alloc(2);
  len.writeUInt16BE(strBuf.length, 0);
  return Buffer.concat([len, strBuf]);
}

function encodeRemainingLength(length: number): Buffer {
  const bytes: number[] = [];
  let n = length;
  do {
    let encoded = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) encoded |= 0x80;
    bytes.push(encoded);
  } while (n > 0);
  return Buffer.from(bytes);
}

/**
 * Minimal MQTT 3.1.1 over TLS publisher for persistent backend environments.
 * Serverless runtimes (Vercel) should route via ECOBREEZE_MQTT_BRIDGE_URL instead.
 */
export async function publishMqttTlsOnce(params: {
  config: MqttTlsConfig;
  topic: string;
  payload: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  let url: URL;
  try {
    url = new URL(params.config.brokerUrl);
  } catch {
    return { ok: false, error: "Invalid MQTT_BROKER_URL." };
  }

  if (url.protocol !== "mqtts:") {
    return {
      ok: false,
      error: "ECOBREEZE cloud MQTT requires mqtts:// (MQTT over TLS).",
    };
  }

  const port = url.port ? Number.parseInt(url.port, 10) : 8883;
  const host = url.hostname;
  const clientId = `ecobreeze-srv-${crypto.randomBytes(4).toString("hex")}`;
  const jsonPayload = JSON.stringify(params.payload);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      try {
        socket.end();
      } catch {
        // Ignore close failure
      }
      resolve({ ok, error });
    };

    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        ca: params.config.caCertPem,
        rejectUnauthorized: true,
        timeout: 4500,
      },
      () => {
        const hasUser = Boolean(params.config.username);
        const hasPass = Boolean(params.config.password);
        const flags =
          0x02 | (hasUser ? 0x80 : 0) | (hasPass ? 0x40 : 0);
        const varHeader = Buffer.concat([
          encodeUtf8String("MQTT"),
          Buffer.from([0x04, flags, 0x00, 0x1e]),
        ]);
        const connectPayloadParts = [encodeUtf8String(clientId)];
        if (hasUser && params.config.username) {
          connectPayloadParts.push(encodeUtf8String(params.config.username));
        }
        if (hasPass && params.config.password) {
          connectPayloadParts.push(encodeUtf8String(params.config.password));
        }
        const connectBody = Buffer.concat([varHeader, ...connectPayloadParts]);
        const connectPacket = Buffer.concat([
          Buffer.from([0x10]),
          encodeRemainingLength(connectBody.length),
          connectBody,
        ]);
        socket.write(connectPacket);
      }
    );

    socket.on("data", (chunk) => {
      // Wait for CONNACK (0x20, 0x02, 0x00, 0x00)
      if (chunk[0] === 0x20) {
        if (chunk[3] !== 0x00) {
          finish(false, `MQTT TLS CONNACK rejected (code ${chunk[3]}).`);
          return;
        }
        const topicBuf = encodeUtf8String(params.topic);
        const msgBuf = Buffer.from(jsonPayload, "utf8");
        const pubBody = Buffer.concat([topicBuf, msgBuf]);
        const pubPacket = Buffer.concat([
          Buffer.from([0x30]),
          encodeRemainingLength(pubBody.length),
          pubBody,
        ]);
        const disconnectPacket = Buffer.from([0xe0, 0x00]);
        socket.write(Buffer.concat([pubPacket, disconnectPacket]), () => {
          finish(true);
        });
      }
    });

    socket.on("timeout", () => finish(false, "MQTT over TLS connection timed out."));
    socket.on("error", (err) => finish(false, err.message));
  });
}
