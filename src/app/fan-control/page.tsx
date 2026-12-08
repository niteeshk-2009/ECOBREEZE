import type { Metadata } from "next";
import { FanControl } from "@/components/controls/FanControl";

export const metadata: Metadata = {
  title: "Fan Control | SMART FAN",
};

export default function FanControlPage() {
  return <FanControl />;
}
