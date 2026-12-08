import type { TelemetryReading } from "@/types/sensor";
import type {
  HardwareProviderStatus,
  OperatingMode,
  TelemetryProvider,
} from "@/types/system";
import {
  buildTelemetryReadingFromSimulation,
  type SimulationState,
} from "./simulation";

/**
 * Frontend demonstration telemetry provider.
 * Wraps the deterministic simulation state behind the TelemetryProvider contract
 * prepared for future ESP32-S2 hardware integration.
 */
export class MockTelemetryProvider implements TelemetryProvider {
  readonly id = "mock-demo-provider";
  readonly status: HardwareProviderStatus = {
    mode: "demo",
    connectionStatus: "simulated",
    controllerName: "ESP32-S2 (Simulated)",
    statusLabel: "Simulated",
  };

  constructor(
    private readonly simState: SimulationState,
    private readonly operatingMode: OperatingMode
  ) {}

  getLatestReading(): TelemetryReading {
    return buildTelemetryReadingFromSimulation(
      this.simState,
      this.operatingMode
    );
  }
}

/**
 * Future ESP32-S2 hardware integration stub.
 * Hardware is not yet connected; reports Disconnected and null sensor readings.
 */
export class Esp32HardwareProviderStub implements TelemetryProvider {
  readonly id = "esp32-s2-hardware-stub";
  readonly status: HardwareProviderStatus = {
    mode: "hardware",
    connectionStatus: "disconnected",
    controllerName: "ESP32-S2 Development Board",
    statusLabel: "Disconnected",
  };

  constructor(private readonly operatingMode: OperatingMode) {}

  getLatestReading(): TelemetryReading {
    return {
      temperatureC: null,
      humidityPercent: null,
      motorOn: false,
      commandedPwmPercent: 0,
      operatingMode: this.operatingMode,
      availability: {
        dht11: "disconnected",
        motorDriver: "disconnected",
      },
      timestamp: new Date().toISOString(),
    };
  }
}
