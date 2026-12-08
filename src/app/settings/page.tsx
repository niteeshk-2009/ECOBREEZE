import type { Metadata } from "next";
import { SystemSettingsView } from "@/components/settings/SystemSettingsView";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return <SystemSettingsView />;
}
