import { RiSidebarFoldLine, RiSidebarUnfoldLine } from "@remixicon/react";

import { Kbd } from "@ds/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ds/ui/tooltip";
import { mac } from "@/lib/platform";
import { cn } from "@/lib/utils";

interface SideNavToggleBtnProps {
  /** True when the sidebar is a rail (desktop) or hidden (mobile). */
  collapsed: boolean;
  toggleCollapse: () => void;
  /** Where the tooltip opens: below in the sidebar's top row, to the right on the rail. */
  tooltipSide?: "top" | "right" | "bottom" | "left";
  className?: string;
}

/**
 * The control that opens and closes the sidebar. It sits in the sidebar's top
 * row, beside the account menu (on the rail, under it); on a small screen a
 * floating copy opens the drawer.
 */
export const SideNavToggleBtn = ({
  collapsed,
  toggleCollapse,
  tooltipSide = "bottom",
  className,
}: SideNavToggleBtnProps) => {
  const Icon = collapsed ? RiSidebarUnfoldLine : RiSidebarFoldLine;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          tabIndex={0}
          type="button"
          onClick={toggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className={cn(
            "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none",
            "transition-[background-color,color,transform] duration-150 ease-out",
            "hover:bg-muted/50 hover:text-foreground active:scale-[0.97] active:duration-75",
            "focus-visible:ring-2 focus-visible:ring-ring/30",
            className
          )}
        >
          <Icon className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side={tooltipSide}>
        {collapsed ? "Expand sidebar" : "Collapse sidebar"} <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd>
        <Kbd>B</Kbd>
      </TooltipContent>
    </Tooltip>
  );
};
