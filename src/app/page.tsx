import type { Metadata } from "next";
import { SystemOverview } from "@/components/dashboard/SystemOverview";

export const metadata: Metadata = {
  title: "ECOBREEZE | Smart Cooling Dashboard",
};

export default function OverviewPage() {
  return <SystemOverview />;
}
