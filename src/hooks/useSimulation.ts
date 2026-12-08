"use client";

import { useSimulationContext } from "@/components/providers/SimulationProvider";

export function useSimulation() {
  return useSimulationContext();
}
