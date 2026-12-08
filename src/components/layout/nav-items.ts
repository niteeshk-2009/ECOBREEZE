import {
  Fan,
  History,
  LayoutDashboard,
  SlidersHorizontal,
  Thermometer,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  pageTitle: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Overview",
    pageTitle: "System Overview",
    icon: LayoutDashboard,
  },
  {
    href: "/temperature",
    label: "Temperature",
    pageTitle: "Temperature Monitoring",
    icon: Thermometer,
  },
  {
    href: "/fan-control",
    label: "Fan Control",
    pageTitle: "Fan Control",
    icon: Fan,
  },
  {
    href: "/fan-history",
    label: "Fan History",
    pageTitle: "Fan History",
    icon: History,
  },
  {
    href: "/settings",
    label: "Settings",
    pageTitle: "Settings",
    icon: SlidersHorizontal,
  },
];

export function getPageTitle(pathname: string): string {
  const match = NAV_ITEMS.find((item) => item.href === pathname);
  return match?.pageTitle ?? "System Overview";
}
