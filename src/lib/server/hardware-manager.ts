import crypto from "node:crypto";
import { closeFanCycle, openFanCycle, updateActiveCycleCommand } from "@/lib/fan-history-store";
import {
  validateCommandAckMessage,
  validateErrorReportMessage,
  validateTelemetryMessage,
} from "@/lib/protocol";
import { authenticateHttpDevice } from "@/lib/server/auth";
import {
  discoverCloudMqttDevices,
  probeEcoBreezeHttpDevice,
  queryEcoBreezeMdns,
} from "@/lib/server/discovery";
import {
  getMqttTopicPaths,
  isCloudMqttBrokerConfigured,
  publishMqttTlsOnce,
} from "@/lib/server/mqtt-tls-client";
import { maskSessionId } from "@/lib/server/session";
import {
  readJsonFile,
  withExclusiveLock,
  writeJsonFileAtomic,
} from "@/lib/server/storage";
import type { FanOperationCycle } from "@/types/history";
import {
  ECOBREEZE_PROTOCOL_NAME,
  ECOBREEZE_PROTOCOL_VERSION,
  type CommandAckMessage,
  type DeviceHealthStatus,
  type DiscoveryRejectionNotice,
  type EcoBreezeCommandInput,
  type HardwareBackendSnapshot,
  type HardwareConnectionState,
  type TelemetryProtocolMessage,
  type TransportKind,
  type VerifiedEcoBreezeDevice,
} from "@/types/protocol";
import type { HistoryPoint, TelemetryReading } from "@/types/sensor";
import type { OperatingMode, SystemEvent } from "@/types/system";

const LOCK_FILE = "active-lock.json";
const DEVICES_FILE = "verified-devices.json";
const CYCLES_FILE = "hardware-cycles.json";
const EVENTS_FILE = "hardware-events.json";
const HISTORY_FILE = "hardware-history.json";

const LOCK_LEASE_TTL_MS = 60_000;
const STALE_TELEMETRY_MS = 12_000;
const COMMAND_TIMEOUT_MS = 5_000;
const MAX_RECONNECT_ATTEMPTS = 3;

interface ActiveLockRecord {
  deviceId: string;
  ownerSessionId: string;
  transport: TransportKind;
  address?: string;
  acquiredAt: string;
  expiresAt: string;
  sessionToken: string;
}

interface PendingCommandEntry {
  commandId: string;
  startedAt: number;
}

export class HardwareOperationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "HardwareOperationError";
  }
}

type SnapshotListener = (snapshot: HardwareBackendSnapshot) => void;

class EcoBreezeHardwareManager {
  private connectionState: HardwareConnectionState = "disconnected";
  private latestTelemetry: TelemetryReading | null = null;
  private deviceHealth: DeviceHealthStatus | null = null;
  private uptimeSeconds: number | null = null;
  private lastCommunicationAt: string | null = null;
  private errorMessage: string | null = null;
  private rejectedNotices: DiscoveryRejectionNotice[] = [];
  private reconnectAttempts = 0;
  private lastDhtFaultLogged = false;
  private lastPollAtMs = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<SnapshotListener>();
  private inFlightCommands = new Map<string, PendingCommandEntry>();
  private cachedAuthSecrets = new Map<string, string>();
  private hydrated = false;

  private devices: VerifiedEcoBreezeDevice[] = [];
  private cycles: FanOperationCycle[] = [];
  private events: SystemEvent[] = [];
  private history: HistoryPoint[] = [];

  private async ensureLoaded(): Promise<void> {
    if (this.hydrated) return;
    const [devices, cycles, events, history, lock] = await Promise.all([
      readJsonFile<VerifiedEcoBreezeDevice[]>(DEVICES_FILE, []),
      readJsonFile<FanOperationCycle[]>(CYCLES_FILE, []),
      readJsonFile<SystemEvent[]>(EVENTS_FILE, []),
      readJsonFile<HistoryPoint[]>(HISTORY_FILE, []),
      readJsonFile<ActiveLockRecord | null>(LOCK_FILE, null),
    ]);
    this.devices = Array.isArray(devices) ? devices : [];
    this.cycles = Array.isArray(cycles) ? cycles : [];
    this.events = Array.isArray(events) ? events : [];
    this.history = Array.isArray(history) ? history : [];

    // Reclaim expired lock cleanly if server restarted
    if (lock && Date.parse(lock.expiresAt) > Date.now()) {
      this.connectionState = "reconnecting";
    } else if (lock) {
      await writeJsonFileAtomic(LOCK_FILE, null);
    }

    this.hydrated = true;
  }

  private async readActiveLock(): Promise<ActiveLockRecord | null> {
    const lock = await readJsonFile<ActiveLockRecord | null>(LOCK_FILE, null);
    if (!lock) return null;
    if (Date.parse(lock.expiresAt) <= Date.now()) {
      await this.releaseExpiredLock(lock);
      return null;
    }
    return lock;
  }

  private async releaseExpiredLock(lock: ActiveLockRecord): Promise<void> {
    await writeJsonFileAtomic(LOCK_FILE, null);
    const nowIso = new Date().toISOString();
    const hadActiveCycle = this.cycles.some((c) => c.status === "active");
    if (hadActiveCycle) {
      this.cycles = closeFanCycle(this.cycles, {
        source: "hardware",
        stoppedAt: nowIso,
        stopTempC: this.latestTelemetry?.temperatureC ?? null,
      });
      await writeJsonFileAtomic(CYCLES_FILE, this.cycles);
    }
    if (this.connectionState === "connected" || this.connectionState === "reconnecting") {
      this.connectionState = "disconnected";
      this.errorMessage = `Hardware lock for ${lock.deviceId} expired due to inactivity.`;
      await this.appendEvent({
        id: `hw-lease-exp-${Date.now()}`,
        type: "hardware_disconnected",
        severity: "warning",
        message: `Device ${lock.deviceId} session lease expired`,
        timestamp: nowIso,
      });
    }
    this.stopPollingPump();
  }

  private async renewLockLease(lock: ActiveLockRecord): Promise<void> {
    const nextLock: ActiveLockRecord = {
      ...lock,
      expiresAt: new Date(Date.now() + LOCK_LEASE_TTL_MS).toISOString(),
    };
    await writeJsonFileAtomic(LOCK_FILE, nextLock);
  }

  private async appendEvent(event: SystemEvent): Promise<void> {
    this.events = [event, ...this.events].slice(0, 80);
    await writeJsonFileAtomic(EVENTS_FILE, this.events);
  }

  private async persistDevices(): Promise<void> {
    await writeJsonFileAtomic(DEVICES_FILE, this.devices);
  }

  private upsertVerifiedDevice(device: VerifiedEcoBreezeDevice): void {
    const idx = this.devices.findIndex((d) => d.deviceId === device.deviceId);
    if (idx >= 0) {
      this.devices[idx] = device;
    } else {
      this.devices = [device, ...this.devices];
    }
  }

  private async buildSnapshot(callerSessionId: string): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();
    const lock = await this.readActiveLock();

    const connectedDevice = lock
      ? (this.devices.find((d) => d.deviceId === lock.deviceId) ?? null)
      : null;

    const nowMs = Date.now();
    const lastCommMs = this.lastCommunicationAt
      ? Date.parse(this.lastCommunicationAt)
      : 0;
    const telemetryStale = Boolean(
      lock &&
        this.connectionState === "connected" &&
        lastCommMs > 0 &&
        nowMs - lastCommMs > STALE_TELEMETRY_MS
    );

    const ownedByCurrentSession = Boolean(
      lock && lock.ownerSessionId === callerSessionId
    );

    return {
      connectionState: this.connectionState,
      transport: lock?.transport ?? connectedDevice?.transport ?? null,
      connectedDevice,
      verifiedDevices: this.devices,
      rejectedNotices: this.rejectedNotices.slice(0, 8),
      lock: {
        locked: Boolean(lock),
        deviceId: lock?.deviceId ?? null,
        ownerSessionMasked: maskSessionId(lock?.ownerSessionId ?? null),
        ownedByCurrentSession,
        acquiredAt: lock?.acquiredAt ?? null,
        expiresAt: lock?.expiresAt ?? null,
      },
      latestTelemetry: lock ? this.latestTelemetry : null,
      telemetryStale,
      deviceHealth: lock ? this.deviceHealth : null,
      uptimeSeconds: lock ? this.uptimeSeconds : null,
      lastCommunicationAt: this.lastCommunicationAt,
      errorMessage: this.errorMessage,
      history: this.history,
      events: this.events,
      fanCycles: this.cycles,
      cloudMqttConfigured: isCloudMqttBrokerConfigured(),
    };
  }

  private async broadcastUpdate(): Promise<void> {
    if (this.listeners.size === 0) return;
    const emptyPlaceholder = {} as HardwareBackendSnapshot;
    for (const listener of this.listeners) {
      try {
        listener(emptyPlaceholder);
      } catch {
        // Listener cleanup handled by SSE route
      }
    }
  }

  subscribe(
    listener: SnapshotListener,
    sessionId: string
  ): () => void {
    const wrapped: SnapshotListener = () => {
      void this.buildSnapshot(sessionId).then((snapshot) => {
        listener(snapshot);
      });
    };
    this.listeners.add(wrapped);
    this.ensurePollingPump();
    return () => {
      this.listeners.delete(wrapped);
      if (this.listeners.size === 0) {
        this.stopPollingPump();
      }
    };
  }

  private ensurePollingPump(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      void this.pollConnectedHttpDeviceIfDue();
    }, 2000);
  }

  private stopPollingPump(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async getStatus(callerSessionId: string): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();
    await this.pollConnectedHttpDeviceIfDue();
    return this.buildSnapshot(callerSessionId);
  }

  async discoverDevices(
    callerSessionId: string,
    manualAddress?: string
  ): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();
    const prevState = this.connectionState;
    const lock = await this.readActiveLock();

    if (!lock) {
      this.connectionState = "discovering";
      this.errorMessage = null;
    }

    const rejections: DiscoveryRejectionNotice[] = [];

    try {
      // 1. Controlled Manual Address probe (if provided)
      if (manualAddress && manualAddress.trim().length > 0) {
        const probe = await probeEcoBreezeHttpDevice(
          manualAddress,
          "manual_address"
        );
        if (probe.compatible && probe.device) {
          this.upsertVerifiedDevice(probe.device);
        } else if (probe.rejection) {
          rejections.push(probe.rejection);
          this.errorMessage = probe.rejection.reason;
        }
      } else {
        // 2. Local network mDNS discovery specifically for _ecobreeze._tcp.local
        const mdnsCandidates = await queryEcoBreezeMdns(1100);
        for (const candidate of mdnsCandidates) {
          const probe = await probeEcoBreezeHttpDevice(
            `http://${candidate.host}:${candidate.port}`,
            "mdns"
          );
          if (probe.compatible && probe.device) {
            this.upsertVerifiedDevice(probe.device);
          } else if (probe.rejection) {
            rejections.push(probe.rejection);
          }
        }

        // 3. Cloud MQTT-over-TLS bridge discovery (if configured)
        const cloudResult = await discoverCloudMqttDevices();
        for (const dev of cloudResult.devices) {
          this.upsertVerifiedDevice(dev);
        }
        rejections.push(...cloudResult.rejections);

        // 4. Re-verify already saved devices on local Wi-Fi so stale IPs refresh cleanly
        for (const existing of [...this.devices]) {
          if (existing.transport === "local_wifi_http" && existing.address) {
            const reprobe = await probeEcoBreezeHttpDevice(
              existing.address,
              existing.verifiedBy === "manual_address"
                ? "manual_address"
                : "mdns"
            );
            if (reprobe.compatible && reprobe.device) {
              this.upsertVerifiedDevice(reprobe.device);
            }
          }
        }
      }

      this.rejectedNotices = rejections;
      await this.persistDevices();

      if (!lock) {
        this.connectionState =
          prevState === "error" && rejections.length > 0 ? "error" : "disconnected";
      }

      await this.broadcastUpdate();
      return this.buildSnapshot(callerSessionId);
    } catch (err) {
      if (!lock) {
        this.connectionState = "error";
      }
      this.errorMessage =
        err instanceof Error ? err.message : "Device discovery failed.";
      await this.broadcastUpdate();
      return this.buildSnapshot(callerSessionId);
    }
  }

  async connectDevice(params: {
    callerSessionId: string;
    deviceId: string;
    address?: string;
    authSecret?: string;
  }): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();

    return withExclusiveLock("hardware-connect", async () => {
      const existingLock = await this.readActiveLock();
      if (existingLock) {
        if (existingLock.deviceId !== params.deviceId) {
          throw new HardwareOperationError(
            `Single-device policy: ECOBREEZE device "${existingLock.deviceId}" is already connected. Explicitly disconnect it before connecting "${params.deviceId}".`,
            409
          );
        }
        if (existingLock.ownerSessionId !== params.callerSessionId) {
          throw new HardwareOperationError(
            `Device "${existingLock.deviceId}" is locked by another active dashboard session.`,
            409
          );
        }
        // Same session requesting already-connected same device
        return this.buildSnapshot(params.callerSessionId);
      }

      this.connectionState = "connecting";
      this.errorMessage = null;
      this.reconnectAttempts = 0;
      await this.broadcastUpdate();

      let device = this.devices.find((d) => d.deviceId === params.deviceId);
      if (params.address && (!device || device.address !== params.address)) {
        const probe = await probeEcoBreezeHttpDevice(
          params.address,
          "manual_address"
        );
        if (!probe.compatible || !probe.device) {
          this.connectionState = "error";
          const reason =
            probe.rejection?.reason ??
            "Target device failed ECOBREEZE identity validation.";
          this.errorMessage = reason;
          await this.broadcastUpdate();
          throw new HardwareOperationError(reason, 422);
        }
        device = probe.device;
        this.upsertVerifiedDevice(device);
        await this.persistDevices();
      }

      if (!device) {
        this.connectionState = "error";
        this.errorMessage = `Device "${params.deviceId}" is not verified. Discover or verify it first.`;
        await this.broadcastUpdate();
        throw new HardwareOperationError(this.errorMessage, 404);
      }

      // Authenticate compatible device via challenge-response
      if (device.transport === "local_wifi_http" && device.address) {
        const authResult = await authenticateHttpDevice({
          baseUrl: device.address,
          deviceId: device.deviceId,
          explicitSecret: params.authSecret,
        });
        if (!authResult.authenticated) {
          this.connectionState = "error";
          this.errorMessage =
            authResult.reason ?? "Device authentication failed.";
          await this.appendEvent({
            id: `hw-auth-fail-${Date.now()}`,
            type: "comm_error",
            severity: "critical",
            message: `Authentication rejected for ${device.deviceName}`,
            detail: this.errorMessage,
            timestamp: new Date().toISOString(),
          });
          await this.broadcastUpdate();
          throw new HardwareOperationError(this.errorMessage, 401);
        }
      }

      if (params.authSecret) {
        this.cachedAuthSecrets.set(device.deviceId, params.authSecret.trim());
      }

      const nowIso = new Date().toISOString();
      const sessionToken = crypto.randomBytes(16).toString("hex");
      const newLock: ActiveLockRecord = {
        deviceId: device.deviceId,
        ownerSessionId: params.callerSessionId,
        transport: device.transport,
        address: device.address,
        acquiredAt: nowIso,
        expiresAt: new Date(Date.now() + LOCK_LEASE_TTL_MS).toISOString(),
        sessionToken,
      };
      await writeJsonFileAtomic(LOCK_FILE, newLock);

      // Notify device of session establishment on local Wi-Fi
      if (device.transport === "local_wifi_http" && device.address) {
        await fetch(`${device.address}/api/ecobreeze/v1/connect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            protocol: ECOBREEZE_PROTOCOL_NAME,
            protocolVersion: ECOBREEZE_PROTOCOL_VERSION,
            type: "connection_establishment",
            deviceId: device.deviceId,
            messageId: `conn-${sessionToken.slice(0, 8)}`,
            timestamp: nowIso,
            sessionToken,
            leaseTtlMs: LOCK_LEASE_TTL_MS,
            transport: device.transport,
          }),
          signal: AbortSignal.timeout(2500),
        }).catch(() => undefined);
      }

      this.connectionState = "connected";
      this.lastCommunicationAt = nowIso;
      this.errorMessage = null;
      this.lastDhtFaultLogged = false;

      // Seed initial reading snapshot from identity operatingState without fabricating temp
      this.latestTelemetry = {
        temperatureC: null,
        humidityPercent: null,
        motorOn: device.operatingState.motorOn,
        commandedPwmPercent: device.operatingState.commandedPwmPercent,
        operatingMode: device.operatingState.operatingMode,
        availability: {
          dht11: "unavailable",
          motorDriver: "hardware",
        },
        timestamp: nowIso,
      };

      await this.appendEvent({
        id: `hw-conn-${Date.now()}`,
        type: "hardware_connected",
        severity: "normal",
        message: `Connected to ${device.deviceName} (${device.hardwareModel}) via Wi-Fi`,
        detail: `ID: ${device.deviceId} • FW ${device.firmwareVersion}`,
        timestamp: nowIso,
      });

      this.ensurePollingPump();
      // Pull immediate telemetry reading
      await this.pollConnectedHttpDevice(device, newLock).catch(() => undefined);
      await this.broadcastUpdate();

      return this.buildSnapshot(params.callerSessionId);
    });
  }

  async disconnectDevice(params: {
    callerSessionId: string;
    deviceId?: string;
    reason?: string;
  }): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();

    return withExclusiveLock("hardware-connect", async () => {
      const lock = await this.readActiveLock();
      if (!lock) {
        this.connectionState = "disconnected";
        this.latestTelemetry = null;
        this.errorMessage = null;
        this.stopPollingPump();
        await this.broadcastUpdate();
        return this.buildSnapshot(params.callerSessionId);
      }

      if (lock.ownerSessionId !== params.callerSessionId) {
        throw new HardwareOperationError(
          "Cannot disconnect: active hardware session belongs to another owner session.",
          403
        );
      }

      if (params.deviceId && params.deviceId !== lock.deviceId) {
        throw new HardwareOperationError(
          `Requested device "${params.deviceId}" is not the active connected device.`,
          404
        );
      }

      const device = this.devices.find((d) => d.deviceId === lock.deviceId);
      const nowIso = new Date().toISOString();

      if (device?.transport === "local_wifi_http" && device.address) {
        await fetch(`${device.address}/api/ecobreeze/v1/disconnect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            protocol: ECOBREEZE_PROTOCOL_NAME,
            protocolVersion: ECOBREEZE_PROTOCOL_VERSION,
            type: "disconnect",
            deviceId: device.deviceId,
            messageId: `disc-${Date.now()}`,
            timestamp: nowIso,
            reason: params.reason ?? "operator_disconnect",
          }),
          signal: AbortSignal.timeout(2000),
        }).catch(() => undefined);
      }

      await writeJsonFileAtomic(LOCK_FILE, null);
      this.stopPollingPump();

      const hasActiveCycle = this.cycles.some((c) => c.status === "active");
      if (hasActiveCycle) {
        this.cycles = closeFanCycle(this.cycles, {
          source: "hardware",
          stoppedAt: nowIso,
          stopTempC: this.latestTelemetry?.temperatureC ?? null,
        });
        await writeJsonFileAtomic(CYCLES_FILE, this.cycles);
      }

      this.connectionState = "disconnected";
      this.latestTelemetry = null;
      this.deviceHealth = null;
      this.uptimeSeconds = null;
      this.errorMessage = null;
      this.reconnectAttempts = 0;

      await this.appendEvent({
        id: `hw-disc-${Date.now()}`,
        type: "hardware_disconnected",
        severity: "info",
        message: `Disconnected from ${device?.deviceName ?? lock.deviceId}`,
        timestamp: nowIso,
      });

      await this.broadcastUpdate();
      return this.buildSnapshot(params.callerSessionId);
    });
  }

  async reconnectDevice(params: {
    callerSessionId: string;
    deviceId?: string;
  }): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();
    const lock = await this.readActiveLock();
    const targetId = params.deviceId ?? lock?.deviceId;

    if (!targetId) {
      throw new HardwareOperationError(
        "No hardware device available to reconnect. Discover or select a device first.",
        404
      );
    }

    if (lock && lock.ownerSessionId !== params.callerSessionId) {
      throw new HardwareOperationError(
        "Active hardware session belongs to another owner session.",
        403
      );
    }

    const device = this.devices.find((d) => d.deviceId === targetId);
    if (!device) {
      throw new HardwareOperationError(`Unknown device "${targetId}".`, 404);
    }

    if (lock) {
      this.connectionState = "reconnecting";
      this.reconnectAttempts = 0;
      this.errorMessage = null;
      await this.broadcastUpdate();
      await this.pollConnectedHttpDevice(device, lock);
      return this.buildSnapshot(params.callerSessionId);
    }

    return this.connectDevice({
      callerSessionId: params.callerSessionId,
      deviceId: targetId,
      address: device.address,
      authSecret: this.cachedAuthSecrets.get(targetId),
    });
  }

  async removeDevice(params: {
    callerSessionId: string;
    deviceId: string;
  }): Promise<HardwareBackendSnapshot> {
    await this.ensureLoaded();
    const lock = await this.readActiveLock();
    if (lock && lock.deviceId === params.deviceId) {
      await this.disconnectDevice({
        callerSessionId: params.callerSessionId,
        deviceId: params.deviceId,
        reason: "device_removed",
      });
    }

    this.devices = this.devices.filter((d) => d.deviceId !== params.deviceId);
    this.cachedAuthSecrets.delete(params.deviceId);
    await this.persistDevices();
    await this.broadcastUpdate();
    return this.buildSnapshot(params.callerSessionId);
  }

  async sendCommand(params: {
    callerSessionId: string;
    deviceId: string;
    command: EcoBreezeCommandInput;
  }): Promise<{ ack: CommandAckMessage; snapshot: HardwareBackendSnapshot }> {
    await this.ensureLoaded();

    const lock = await this.readActiveLock();
    if (!lock) {
      throw new HardwareOperationError(
        "HARDWARE DISCONNECTED: Connect an ECOBREEZE ESP32 device before issuing commands.",
        409
      );
    }

    if (lock.ownerSessionId !== params.callerSessionId) {
      throw new HardwareOperationError(
        "Unauthorized command rejected: hardware lock belongs to a different dashboard session.",
        403
      );
    }

    if (lock.deviceId !== params.deviceId) {
      throw new HardwareOperationError(
        `Single-device restriction: commands can only target active device "${lock.deviceId}".`,
        403
      );
    }

    if (
      this.connectionState !== "connected" &&
      this.connectionState !== "reconnecting"
    ) {
      throw new HardwareOperationError(
        "Device is not ready to accept commands.",
        409
      );
    }

    const device = this.devices.find((d) => d.deviceId === lock.deviceId);
    if (!device) {
      throw new HardwareOperationError("Locked hardware record not found.", 404);
    }

    const dedupKey = `${device.deviceId}:${JSON.stringify(params.command)}`;
    const existingFlight = this.inFlightCommands.get(dedupKey);
    if (existingFlight && Date.now() - existingFlight.startedAt < 1200) {
      throw new HardwareOperationError(
        "Duplicate command suppressed while identical command is awaiting acknowledgement.",
        429
      );
    }

    const commandId = `cmd-${crypto.randomBytes(6).toString("hex")}`;
    const nowIso = new Date().toISOString();
    const payload = {
      protocol: ECOBREEZE_PROTOCOL_NAME,
      protocolVersion: ECOBREEZE_PROTOCOL_VERSION,
      deviceId: device.deviceId,
      messageId: commandId,
      commandId,
      timestamp: nowIso,
      ...params.command,
    };

    this.inFlightCommands.set(dedupKey, { commandId, startedAt: Date.now() });

    try {
      let ack: CommandAckMessage;

      if (device.transport === "local_wifi_http" && device.address) {
        const res = await fetch(`${device.address}/api/ecobreeze/v1/command`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-EcoBreeze-Session": lock.sessionToken,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS),
        });

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new HardwareOperationError(
            `ESP32 rejected command (HTTP ${res.status})${text ? `: ${text}` : ""}`,
            502
          );
        }

        const rawAck: unknown = await res.json();
        const checked = validateCommandAckMessage(rawAck);
        if (!checked.valid || !checked.data) {
          throw new HardwareOperationError(
            checked.reason ?? "Invalid command_ack response from ESP32.",
            502
          );
        }
        if (checked.data.commandId !== commandId) {
          throw new HardwareOperationError(
            "Mismatched commandId in ESP32 acknowledgement.",
            502
          );
        }
        if (!checked.data.accepted) {
          throw new HardwareOperationError(
            checked.data.error ?? "Command rejected by ESP32 firmware.",
            422
          );
        }
        ack = checked.data;
      } else if (device.transport === "cloud_mqtt_tls") {
        // Cloud MQTT bridge command path
        const bridgeUrl = process.env.ECOBREEZE_MQTT_BRIDGE_URL?.trim();
        if (bridgeUrl) {
          const res = await fetch(`${bridgeUrl}/devices/${device.deviceId}/command`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(process.env.ESP32_GATEWAY_TOKEN
                ? { Authorization: `Bearer ${process.env.ESP32_GATEWAY_TOKEN}` }
                : {}),
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(COMMAND_TIMEOUT_MS),
          });
          if (!res.ok) {
            throw new HardwareOperationError(
              `MQTT bridge command delivery failed (HTTP ${res.status}).`,
              502
            );
          }
          const checked = validateCommandAckMessage(await res.json());
          if (!checked.valid || !checked.data || !checked.data.accepted) {
            throw new HardwareOperationError(
              checked.data?.error ?? checked.reason ?? "Command unacknowledged.",
              502
            );
          }
          ack = checked.data;
        } else if (process.env.MQTT_BROKER_URL) {
          const pub = await publishMqttTlsOnce({
            config: {
              brokerUrl: process.env.MQTT_BROKER_URL,
              username: process.env.MQTT_USERNAME,
              password: process.env.MQTT_PASSWORD,
            },
            topic: getMqttTopicPaths(device.deviceId).commands,
            payload,
          });
          if (!pub.ok) {
            throw new HardwareOperationError(
              pub.error ?? "MQTT TLS publish failed.",
              502
            );
          }
          throw new HardwareOperationError(
            "Direct MQTT publish succeeded, but persistent ECOBREEZE_MQTT_BRIDGE_URL is required to receive asynchronous ESP32 command_ack replies.",
            502
          );
        } else {
          throw new HardwareOperationError(
            "Cloud MQTT transport is not configured.",
            500
          );
        }
      } else {
        throw new HardwareOperationError(
          "No valid transport address on connected device.",
          500
        );
      }

      // Sync verified device operatingState from acknowledgement
      await this.applyAcknowledgedState(device, ack, params.command);
      await this.renewLockLease(lock);
      await this.broadcastUpdate();

      return {
        ack,
        snapshot: await this.buildSnapshot(params.callerSessionId),
      };
    } catch (err) {
      const msg =
        err instanceof HardwareOperationError
          ? err.message
          : err instanceof Error && err.name === "TimeoutError"
            ? `Command timeout after ${COMMAND_TIMEOUT_MS}ms waiting for ESP32 acknowledgement.`
            : err instanceof Error
              ? err.message
              : "Command delivery failed.";

      this.errorMessage = msg;
      await this.appendEvent({
        id: `hw-cmd-err-${Date.now()}`,
        type: "comm_error",
        severity: "critical",
        message: `Command failed (${params.command.type})`,
        detail: msg,
        timestamp: new Date().toISOString(),
      });
      await this.broadcastUpdate();

      if (err instanceof HardwareOperationError) {
        throw err;
      }
      throw new HardwareOperationError(msg, 504);
    } finally {
      this.inFlightCommands.delete(dedupKey);
    }
  }

  private async applyAcknowledgedState(
    device: VerifiedEcoBreezeDevice,
    ack: CommandAckMessage,
    cmd: EcoBreezeCommandInput
  ): Promise<void> {
    const prevTelemetry = this.latestTelemetry;
    const prevMotorOn = prevTelemetry?.motorOn ?? false;
    const nextState = ack.operatingState;
    const ackTs = ack.timestamp || new Date().toISOString();

    device.operatingState = nextState;
    device.lastVerifiedAt = ackTs;
    this.lastCommunicationAt = ackTs;
    this.connectionState = "connected";
    this.errorMessage = null;

    this.latestTelemetry = {
      temperatureC: prevTelemetry?.temperatureC ?? null,
      humidityPercent: prevTelemetry?.humidityPercent ?? null,
      motorOn: nextState.motorOn,
      commandedPwmPercent: nextState.commandedPwmPercent,
      operatingMode: nextState.operatingMode,
      availability: prevTelemetry?.availability ?? {
        dht11: "unavailable",
        motorDriver: "hardware",
      },
      timestamp: ackTs,
    };

    if (cmd.type === "mode_command") {
      await this.appendEvent({
        id: `hw-mode-${Date.now()}`,
        type: "mode_changed",
        severity: "info",
        message: `Hardware operating mode set to ${nextState.operatingMode}`,
        timestamp: ackTs,
      });
    } else if (cmd.type === "threshold_update") {
      await this.appendEvent({
        id: `hw-thr-${Date.now()}`,
        type: "config_updated",
        severity: "info",
        message: `ESP32 thresholds updated (ON >= ${nextState.activationTempC.toFixed(1)}°C, OFF <= ${nextState.deactivationTempC.toFixed(1)}°C)`,
        timestamp: ackTs,
      });
    } else if (cmd.type === "pwm_command") {
      await this.appendEvent({
        id: `hw-pwm-${Date.now()}`,
        type: "pwm_changed",
        severity: "info",
        message: `Commanded PWM updated to ${nextState.commandedPwmPercent}% (${nextState.operatingMode})`,
        timestamp: ackTs,
      });
    }

    await this.syncHardwareFanCycles({
      prevMotorOn,
      nextMotorOn: nextState.motorOn,
      nextPwm: nextState.commandedPwmPercent,
      mode: nextState.operatingMode,
      tempC: this.latestTelemetry.temperatureC,
      reason:
        cmd.type === "fan_power"
          ? `Manual command on ${device.deviceName}`
          : `Operating state acknowledged by ${device.deviceName}`,
      timestamp: ackTs,
    });
  }

  async ingestTelemetryPayload(
    rawPayload: unknown
  ): Promise<{ accepted: boolean; reason?: string }> {
    await this.ensureLoaded();

    // Check error_report messages as well
    if (
      typeof rawPayload === "object" &&
      rawPayload !== null &&
      (rawPayload as Record<string, unknown>).type === "error_report"
    ) {
      const errCheck = validateErrorReportMessage(rawPayload);
      if (!errCheck.valid || !errCheck.data) {
        return { accepted: false, reason: errCheck.reason };
      }
      const lock = await this.readActiveLock();
      if (!lock || lock.deviceId !== errCheck.data.deviceId) {
        return { accepted: false, reason: "Telemetry/error from unauthenticated or unlocked device." };
      }
      await this.appendEvent({
        id: `hw-err-${Date.now()}`,
        type: "comm_error",
        severity: errCheck.data.severity,
        message: `${errCheck.data.code}: ${errCheck.data.message}`,
        timestamp: errCheck.data.timestamp,
      });
      await this.broadcastUpdate();
      return { accepted: true };
    }

    const check = validateTelemetryMessage(rawPayload);
    if (!check.valid || !check.data) {
      return { accepted: false, reason: check.reason };
    }

    const msg = check.data;
    const lock = await this.readActiveLock();
    if (!lock || lock.deviceId !== msg.deviceId) {
      return {
        accepted: false,
        reason: `Rejected telemetry from unauthorized device "${msg.deviceId}".`,
      };
    }

    await this.applyTelemetryMessage(msg, lock);
    await this.broadcastUpdate();
    return { accepted: true };
  }

  private async applyTelemetryMessage(
    msg: TelemetryProtocolMessage,
    lock: ActiveLockRecord
  ): Promise<void> {
    const prev = this.latestTelemetry;
    const prevMotorOn = prev?.motorOn ?? false;
    const nowIso = msg.timestamp || new Date().toISOString();

    this.connectionState = "connected";
    this.reconnectAttempts = 0;
    this.errorMessage = msg.sensorValid
      ? null
      : "DHT11 sensor reading invalid or disconnected on ESP32.";
    this.lastCommunicationAt = new Date().toISOString();
    this.deviceHealth = msg.healthStatus;
    this.uptimeSeconds = msg.uptimeSeconds;

    const device = this.devices.find((d) => d.deviceId === msg.deviceId);
    if (device) {
      device.operatingState = {
        operatingMode: msg.operatingMode,
        motorOn: msg.fanOn,
        commandedPwmPercent: msg.commandedPwmPercent,
        activationTempC: msg.activationTempC,
        deactivationTempC: msg.deactivationTempC,
      };
      device.lastVerifiedAt = this.lastCommunicationAt;
    }

    this.latestTelemetry = {
      temperatureC: msg.temperatureC,
      humidityPercent: msg.humidityPercent,
      motorOn: msg.fanOn,
      commandedPwmPercent: msg.commandedPwmPercent,
      operatingMode: msg.operatingMode,
      availability: {
        dht11: msg.sensorValid ? "hardware" : "unavailable",
        motorDriver: "hardware",
      },
      timestamp: nowIso,
    };

    if (!msg.sensorValid && !this.lastDhtFaultLogged) {
      this.lastDhtFaultLogged = true;
      await this.appendEvent({
        id: `hw-dht-fault-${Date.now()}`,
        type: "sensor_unavailable",
        severity: "critical",
        message: "DHT11 sensor unavailable on ESP32-S2",
        timestamp: nowIso,
      });
    } else if (msg.sensorValid && this.lastDhtFaultLogged) {
      this.lastDhtFaultLogged = false;
      await this.appendEvent({
        id: `hw-dht-ok-${Date.now()}`,
        type: "config_updated",
        severity: "normal",
        message: "DHT11 sensor readings restored",
        timestamp: nowIso,
      });
    }

    if (
      msg.sensorValid &&
      msg.temperatureC !== null &&
      msg.humidityPercent !== null
    ) {
      const parsedDate = new Date(nowIso);
      const label = parsedDate.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      const point: HistoryPoint = {
        timestamp: nowIso,
        label,
        temperatureC: msg.temperatureC,
        humidityPercent: msg.humidityPercent,
        motorOn: msg.fanOn,
        commandedPwmPercent: msg.commandedPwmPercent,
      };
      this.history = [...this.history, point].slice(-288);
      await writeJsonFileAtomic(HISTORY_FILE, this.history);
    }

    // Detect ON/OFF motor transition driven by ESP32 hysteresis or manual state
    if (prev && prevMotorOn !== msg.fanOn) {
      await this.appendEvent({
        id: `hw-motor-${Date.now()}`,
        type: msg.fanOn ? "motor_on" : "motor_off",
        severity: msg.fanOn ? "normal" : "info",
        message: msg.fanOn
          ? `Fan motor switched ON (${msg.operatingMode})`
          : `Fan motor switched OFF (${msg.operatingMode})`,
        detail:
          msg.temperatureC !== null
            ? `${msg.temperatureC.toFixed(1)}°C • PWM ${msg.commandedPwmPercent}%`
            : `PWM ${msg.commandedPwmPercent}%`,
        timestamp: nowIso,
      });
    }

    await this.syncHardwareFanCycles({
      prevMotorOn,
      nextMotorOn: msg.fanOn,
      nextPwm: msg.commandedPwmPercent,
      mode: msg.operatingMode,
      tempC: msg.temperatureC,
      reason:
        msg.operatingMode === "AUTO"
          ? msg.fanOn
            ? `Temperature >= ${msg.activationTempC.toFixed(1)}°C hysteresis activation`
            : `Temperature <= ${msg.deactivationTempC.toFixed(1)}°C hysteresis deactivation`
          : "Manual control on ESP32-S2",
      timestamp: nowIso,
    });

    await this.renewLockLease(lock);
  }

  private async syncHardwareFanCycles(params: {
    prevMotorOn: boolean;
    nextMotorOn: boolean;
    nextPwm: number;
    mode: OperatingMode;
    tempC: number | null;
    reason: string;
    timestamp: string;
  }): Promise<void> {
    let changed = false;

    if (!params.prevMotorOn && params.nextMotorOn) {
      this.cycles = openFanCycle(this.cycles, {
        source: "hardware",
        cycleKey: `hw-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
        startedAt: params.timestamp,
        commandedPwmPercent: params.nextPwm,
        mode: params.mode,
        activationReason: params.reason,
        startTempC: params.tempC,
      });
      changed = true;
    } else if (params.prevMotorOn && !params.nextMotorOn) {
      this.cycles = closeFanCycle(this.cycles, {
        source: "hardware",
        stoppedAt: params.timestamp,
        stopTempC: params.tempC,
      });
      changed = true;
    } else if (params.nextMotorOn) {
      this.cycles = updateActiveCycleCommand(
        this.cycles,
        "hardware",
        params.nextPwm,
        params.mode
      );
      changed = true;
    }

    if (changed) {
      await writeJsonFileAtomic(CYCLES_FILE, this.cycles);
    }
  }

  private async pollConnectedHttpDeviceIfDue(): Promise<void> {
    const now = Date.now();
    if (now - this.lastPollAtMs < 1800) return;

    const lock = await this.readActiveLock();
    if (!lock) return;

    const device = this.devices.find((d) => d.deviceId === lock.deviceId);
    if (!device || device.transport !== "local_wifi_http" || !device.address) {
      return;
    }

    this.lastPollAtMs = now;
    await this.pollConnectedHttpDevice(device, lock);
  }

  private async pollConnectedHttpDevice(
    device: VerifiedEcoBreezeDevice,
    lock: ActiveLockRecord
  ): Promise<void> {
    if (!device.address) return;

    try {
      const res = await fetch(`${device.address}/api/ecobreeze/v1/telemetry`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "X-EcoBreeze-Session": lock.sessionToken,
        },
        signal: AbortSignal.timeout(2200),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const raw: unknown = await res.json();
      const checked = validateTelemetryMessage(raw);
      if (!checked.valid || !checked.data) {
        throw new Error(checked.reason ?? "Invalid telemetry packet.");
      }
      if (checked.data.deviceId !== lock.deviceId) {
        throw new Error("Telemetry deviceId mismatch with active lock.");
      }

      await this.applyTelemetryMessage(checked.data, lock);
      await this.broadcastUpdate();
    } catch (err) {
      this.reconnectAttempts += 1;
      const reason =
        err instanceof Error ? err.message : "Wi-Fi telemetry poll failed";

      if (this.reconnectAttempts <= MAX_RECONNECT_ATTEMPTS) {
        this.connectionState = "reconnecting";
        this.errorMessage = `Reconnecting to ${device.deviceName} (attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}): ${reason}`;
      } else {
        this.connectionState = "error";
        this.errorMessage = `Lost Wi-Fi communication with ${device.deviceName}: ${reason}`;
        await this.appendEvent({
          id: `hw-lost-${Date.now()}`,
          type: "comm_error",
          severity: "critical",
          message: `Connection lost to ${device.deviceName}`,
          detail: reason,
          timestamp: new Date().toISOString(),
        });
      }
      await this.broadcastUpdate();
    }
  }
}

const globalForHardware = globalThis as typeof globalThis & {
  __ecobreezeHardwareManager?: EcoBreezeHardwareManager;
};

export function getHardwareManager(): EcoBreezeHardwareManager {
  if (!globalForHardware.__ecobreezeHardwareManager) {
    globalForHardware.__ecobreezeHardwareManager = new EcoBreezeHardwareManager();
  }
  return globalForHardware.__ecobreezeHardwareManager;
}
