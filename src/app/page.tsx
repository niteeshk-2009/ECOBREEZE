import type { Metadata } from "next";
import { SystemOverview } from "@/components/dashboard/SystemOverview";

export const metadata: Metadata = {
  title: "System Overview | SMART FAN",
};

export default function OverviewPage() {
  return <SystemOverview />;
}
