import type { Metadata } from "next";
import { LiquidLevelMonitor } from "@/components/sensors/LiquidLevelMonitor";

export const metadata: Metadata = {
  title: "Liquid Level Monitoring | SMART FAN",
};

export default function LiquidLevelPage() {
  return <LiquidLevelMonitor />;
}
