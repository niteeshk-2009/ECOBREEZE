import type { Metadata } from "next";
import { TemperatureMonitor } from "@/components/sensors/TemperatureMonitor";

export const metadata: Metadata = {
  title: "Temperature Monitoring",
};

export default function TemperaturePage() {
  return <TemperatureMonitor />;
}
