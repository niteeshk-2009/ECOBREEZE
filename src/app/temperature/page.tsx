import type { Metadata } from "next";
import { TemperatureMonitor } from "@/components/sensors/TemperatureMonitor";

export const metadata: Metadata = {
  title: "Temperature Monitoring | SMART FAN",
};

export default function TemperaturePage() {
  return <TemperatureMonitor />;
}
