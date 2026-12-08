import type { Metadata } from "next";
import { SystemSettingsView } from "@/components/settings/SystemSettingsView";

export const metadata: Metadata = {
  title: "System Settings | SMART FAN",
};

export default function SettingsPage() {
  return <SystemSettingsView />;
}
