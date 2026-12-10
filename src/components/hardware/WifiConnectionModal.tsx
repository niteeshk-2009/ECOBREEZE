"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useSimulation } from "@/hooks/useSimulation";
import { cn, formatDateTime } from "@/lib/utils";
import type { HardwareConnectionState } from "@/types/protocol";

const STATE_BADGE: Record<
  HardwareConnectionState,
  { label: string; variant: BadgeProps["variant"] }
> = {
  disconnected: { label: "Disconnected", variant: "inactive" },
  discovering: { label: "Discovering...", variant: "info" },
  connecting: { label: "Connecting...", variant: "info" },
  connected: { label: "Connected", variant: "normal" },
  reconnecting: { label: "Reconnecting...", variant: "warning" },
  error: { label: "Connection Error", variant: "critical" },
};

export function WifiConnectionModal() {
  const {
    isWifiModalOpen,
    closeWifiModal,
    hardwareConnectionState,
    connectedDevice,
    verifiedDevices,
    rejectedNotices,
    hardwareLock,
    lastCommunicationAt,
    hardwareError,
    hardwareCommandError,
    cloudMqttConfigured,
    discoverHardware,
    connectHardware,
    disconnectHardware,
    reconnectHardware,
    forgetHardwareDevice,
    clearHardwareCommandError,
  } = useSimulation();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const addressInputId = useId();
  const secretInputId = useId();

  const [manualAddress, setManualAddress] = useState("");
  const [authSecret, setAuthSecret] = useState("");
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);

  // Open/close native <dialog> via showModal() without duplicating focus traps or Esc handlers
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isWifiModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isWifiModalOpen && dialog.open) {
      dialog.close();
    }
  }, [isWifiModalOpen]);

  // Progressive fallback for browsers lacking native closedby="any" light-dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const handleClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };

    dialog.addEventListener("click", handleClick);
    return () => dialog.removeEventListener("click", handleClick);
  }, []);

  const handleClose = () => {
    clearHardwareCommandError();
    closeWifiModal();
  };

  const handleDiscover = async () => {
    clearHardwareCommandError();
    await discoverHardware();
  };

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAddress.trim()) return;
    clearHardwareCommandError();
    await discoverHardware(manualAddress.trim());
  };

  const handleConnect = async (deviceId: string, address?: string) => {
    setBusyDeviceId(deviceId);
    try {
      await connectHardware({
        deviceId,
        address,
        authSecret: authSecret.trim() || undefined,
      });
    } finally {
      setBusyDeviceId(null);
    }
  };

  const stateMeta = STATE_BADGE[hardwareConnectionState];
  const combinedError = hardwareCommandError ?? hardwareError;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="m-auto w-[min(94vw,44rem)] max-h-[88vh] overflow-y-auto rounded-[20px] border border-line bg-card p-0 text-ink shadow-[0_24px_64px_rgba(1,11,23,0.45)]"
    >
      <div className="space-y-5 p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-start gap-3">
            <div className="bg-nav-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_4px_14px_rgba(21,159,239,0.28)]">
              {hardwareConnectionState === "connected" ? (
                <Wifi aria-hidden="true" className="h-5 w-5" />
              ) : (
                <WifiOff aria-hidden="true" className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 id={titleId} className="text-base font-semibold text-ink">
                  ECOBREEZE Wi-Fi Connection Manager
                </h1>
                <Badge variant={stateMeta.variant}>{stateMeta.label}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Wi-Fi only ({cloudMqttConfigured ? "Local mDNS / Cloud MQTT-TLS" : "Local _ecobreeze._tcp mDNS & Verified IP"}). Only authenticated ECOBREEZE v1.0 ESP32 controllers are permitted.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Wi-Fi Connection Manager"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-card-secondary text-ink-muted transition-colors hover:bg-hover hover:text-ink cursor-pointer"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        {/* Error banner */}
        {combinedError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-3.5 py-2.5 text-xs text-[#B91C1C] dark:text-[#FB7185]"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="flex-1">{combinedError}</p>
          </div>
        )}

        {/* Active / Single-Device Lock Summary */}
        <section
          aria-label="Current hardware connection"
          className="rounded-2xl border border-line bg-card-secondary p-4"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Lock aria-hidden="true" className="h-3.5 w-3.5 text-accent" />
                <span>Single-Device Session Policy</span>
              </div>
              {connectedDevice ? (
                <p className="text-xs text-ink-muted">
                  Active lock held by{" "}
                  <strong className="text-ink">{connectedDevice.deviceName}</strong>{" "}
                  (<span className="font-mono">{connectedDevice.deviceId}</span>)
                  {lastCommunicationAt
                    ? ` • Last comm: ${formatDateTime(lastCommunicationAt)}`
                    : ""}
                </p>
              ) : (
                <p className="text-xs text-ink-muted">
                  No ESP32 controller is currently locked. Discover or verify an
                  ECOBREEZE device below to connect.
                </p>
              )}
            </div>

            {hardwareLock.locked && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void reconnectHardware(connectedDevice?.deviceId)}
                  disabled={hardwareConnectionState === "connecting"}
                >
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Reconnect</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void disconnectHardware(connectedDevice?.deviceId)}
                >
                  <WifiOff aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Discovery & Controlled Manual Address Probe */}
        <section aria-label="Discover ECOBREEZE devices" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Device Discovery & Verification
              </h2>
              <p className="text-xs text-ink-muted">
                Queries <span className="font-mono">_ecobreeze._tcp</span> over Wi-Fi and verifies protocol identity. Non-ECOBREEZE devices are rejected.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              autoFocus
              disabled={hardwareConnectionState === "discovering"}
              onClick={() => void handleDiscover()}
            >
              <Search
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5",
                  hardwareConnectionState === "discovering" && "animate-spin"
                )}
              />
              <span>
                {hardwareConnectionState === "discovering"
                  ? "Discovering..."
                  : "Discover ECOBREEZE Devices"}
              </span>
            </Button>
          </div>

          <form
            onSubmit={handleManualVerify}
            className="grid grid-cols-1 gap-2.5 rounded-xl border border-line bg-card-secondary p-3 sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-5 space-y-1">
              <Label htmlFor={addressInputId} className="text-[11px] font-medium">
                Manual Wi-Fi IP / Host (Fallback)
              </Label>
              <Input
                id={addressInputId}
                type="text"
                placeholder="e.g. 192.168.1.45:8080"
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
              />
            </div>

            <div className="sm:col-span-4 space-y-1">
              <Label htmlFor={secretInputId} className="text-[11px] font-medium">
                Pairing Token (if not in env)
              </Label>
              <Input
                id={secretInputId}
                type="password"
                placeholder="Device HMAC secret"
                value={authSecret}
                onChange={(e) => setAuthSecret(e.target.value)}
              />
            </div>

            <div className="sm:col-span-3">
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={
                  !manualAddress.trim() ||
                  hardwareConnectionState === "discovering"
                }
              >
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Verify & Add</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Verified Compatible Devices List */}
        <section aria-label="Verified compatible devices" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              Verified Compatible Devices ({verifiedDevices.length})
            </h2>
          </div>

          {verifiedDevices.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-card-secondary px-4 py-6 text-center">
              <Cpu
                aria-hidden="true"
                className="mx-auto mb-2 h-5 w-5 text-ink-muted"
              />
              <p className="text-xs font-medium text-ink">
                No verified ECOBREEZE devices found yet
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                Power on your ESP32-S2 running ECOBREEZE v1.0 firmware on the same Wi-Fi network, click Discover, or enter its IP address above.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {verifiedDevices.map((device) => {
                const isThisConnected =
                  hardwareLock.locked && hardwareLock.deviceId === device.deviceId;
                const anotherConnected =
                  hardwareLock.locked && hardwareLock.deviceId !== device.deviceId;

                return (
                  <li
                    key={device.deviceId}
                    className={cn(
                      "rounded-2xl border p-4 transition-colors",
                      isThisConnected
                        ? "border-[var(--accent-primary)]/50 bg-card-secondary"
                        : "border-line bg-card"
                    )}
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {device.deviceName}
                          </span>
                          <Badge variant={isThisConnected ? "normal" : "info"}>
                            {isThisConnected ? (
                              <>
                                <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                                <span>Active</span>
                              </>
                            ) : (
                              device.hardwareModel
                            )}
                          </Badge>
                          <Badge variant="inactive">
                            v{device.protocolVersion}
                          </Badge>
                        </div>

                        <p className="text-xs text-ink-muted font-mono">
                          ID: {device.deviceId} • FW {device.firmwareVersion} •{" "}
                          {device.transport === "cloud_mqtt_tls"
                            ? "Cloud MQTT (TLS)"
                            : device.address ?? "Wi-Fi LAN"}
                        </p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {device.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="rounded-md border border-line bg-card-secondary px-2 py-0.5 text-[10px] font-medium text-ink-muted"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {isThisConnected ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => void disconnectHardware(device.deviceId)}
                          >
                            Disconnect
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={
                              anotherConnected ||
                              busyDeviceId === device.deviceId ||
                              hardwareConnectionState === "connecting"
                            }
                            title={
                              anotherConnected
                                ? "Disconnect the active device before connecting another."
                                : undefined
                            }
                            onClick={() =>
                              void handleConnect(device.deviceId, device.address)
                            }
                          >
                            {busyDeviceId === device.deviceId
                              ? "Authenticating..."
                              : anotherConnected
                                ? "Locked by Active Device"
                                : "Connect"}
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${device.deviceName}`}
                          onClick={() => void forgetHardwareDevice(device.deviceId)}
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Rejected / Incompatible Diagnostics */}
        {rejectedNotices.length > 0 && (
          <section aria-label="Rejected incompatible hosts" className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink-muted">
              Rejected Non-ECOBREEZE Endpoints
            </h3>
            <ul className="space-y-1">
              {rejectedNotices.map((item, idx) => (
                <li
                  key={`${item.address}-${idx}`}
                  className="rounded-lg border border-line bg-card-secondary px-3 py-1.5 text-[11px] text-ink-muted"
                >
                  <span className="font-mono text-ink">{item.address}</span>:{" "}
                  {item.reason}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </dialog>
  );
}
