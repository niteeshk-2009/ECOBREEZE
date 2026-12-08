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
 * Wraps the predictable simulation state behind the same TelemetryProvider contract
 * that will later be used by the ESP32-S2 hardware transport.
 */
export class MockTelemetryProvider implements TelemetryProvider {
  readonly id = "mock-demo-provider";
  readonly status: HardwareProviderStatus = {
    mode: "demo",
    connectionStatus: "simulated",
    controllerName: "ESP32-S2 (Simulated)",
    statusLabel: "Demo Mode: Simulated",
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
 * Hardware is not yet connected; intentionally reports Disconnected and null sensor values
 * without attempting fake network connections or fabricated live readings.
 */
export class Esp32HardwareProviderStub implements TelemetryProvider {
  readonly id = "esp32-s2-hardware-stub";
  readonly status: HardwareProviderStatus = {
    mode: "hardware",
    connectionStatus: "disconnected",
    controllerName: "ESP32-S2 Development Board",
    statusLabel: "Hardware Mode: Disconnected",
  };

  constructor(private readonly operatingMode: OperatingMode) {}

  getLatestReading(): TelemetryReading {
    return {
      temperatureC: null,
      humidityPercent: null,
      liquidDetected: null,
      liquidState: "unavailable",
      motorOn: false,
      commandedPwmPercent: 0,
      operatingMode: this.operatingMode,
      availability: {
        dht11: "disconnected",
        opticalLiquidSensor: "disconnected",
        motorDriver: "disconnected",
      },
      timestamp: new Date().toISOString(),
    };
  }
}
