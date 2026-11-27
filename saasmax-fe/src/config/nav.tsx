import type { ReactNode } from "react";
import { ChatIcon, DashboardIcon } from "@ds/icons";

export type NavItem = {
  title: string;
  path: string;
  icon?: ReactNode;
  /** Other paths that also light this item. */
  activeOn?: string[];
  /** A small label after the title ("Beta"). */
  badge?: string;
  /** A number after the title. */
  count?: number;
};

export type NavGroup = { title: string; items: NavItem[] };

/** The sidebar, top to bottom. Each group is named for screen readers; icons size themselves. */
export const NAV: NavGroup[] = [
  {
    title: "Main",
    items: [
      { title: "Dashboard", path: "/dashboard", icon: <DashboardIcon /> },
      { title: "Ask the data", path: "/explorer", icon: <ChatIcon /> },
    ],
  },
];
