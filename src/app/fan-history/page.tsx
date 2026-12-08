import type { Metadata } from "next";
import { FanHistoryView } from "@/components/history/FanHistoryView";

export const metadata: Metadata = {
  title: "Fan History",
};

export default function FanHistoryPage() {
  return <FanHistoryView />;
}
