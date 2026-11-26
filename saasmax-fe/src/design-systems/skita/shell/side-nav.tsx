import { useEffect, useMemo, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { RiMoonLine, RiSunLine } from "@remixicon/react";

import { NavHighlightProvider, NavItem } from "./nav-item";
import BrandMark from "./brand-mark";
import { SideNavToggleBtn } from "./side-nav-toggle-btn";
import { useTheme } from "@/components/theme-provider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@ds/ui/tooltip";
import { useClickOutside } from "@/hooks/use-click-outside";
import { useSidebar } from "@/hooks/use-sidebar";
import type { NavGroup } from "@/config/nav";
import { mac } from "@/lib/platform";
import { cn } from "@/lib/utils";

/** A field or editor where ⌘B / Ctrl+B means bold, not the sidebar. */
const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || Boolean(target.closest("input, textarea, select")));

const onPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(path + "/");

/**
 * The app shell, as skita-fe's (Linear-style): a borderless grey sidebar, and
 * the content as an inset panel on the sidebar's ground from `lg` — a hairline,
 * an 8px corner, a soft shadow. Only the content column scrolls.
 *
 * There is no top bar. The sidebar's top row is the product's mark (a link
 * home) and the sidebar toggle; the groups below are named for
 * assistive tech but not drawn; the light/dark switch sits at the foot. On
 * desktop the sidebar collapses to a 52px icon rail (⌘B); on a small screen it
 * is a drawer over the content, opened by a floating toggle.
 */
export default function SideNav({
  navBar,
  children,
}: {
  navBar: NavGroup[];
  children: React.ReactNode;
}) {
  const sideNavRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const { isSmallScreen, sidebarOpen, setSidebarOpen } =
    useSidebar("(min-width: 1024px)");
  const rail = !isSmallScreen && !sidebarOpen;
  const drawerOpen = isSmallScreen && sidebarOpen;
  const onNavigate = isSmallScreen ? () => setSidebarOpen(false) : undefined;
  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  // The longest matching path wins, so a nested route lights only its own item.
  const selectedPath = useMemo(
    () =>
      navBar
        .flatMap((group) => group.items)
        .filter(
          (item) =>
            onPath(pathname, item.path) ||
            (item.activeOn ?? []).some((p) => onPath(pathname, p)),
        )
        .sort((a, b) => b.path.length - a.path.length)[0]?.path ?? null,
    [navBar, pathname],
  );

  // No page scroll behind the open drawer; Esc closes it.
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, setSidebarOpen]);

  useClickOutside(sideNavRef, drawerOpen, () => setSidebarOpen(false));

  // ⌘B / Ctrl+B toggles the sidebar, except in a text field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey) return;
      if (!(mac ? event.metaKey : event.ctrlKey) || event.key.toLowerCase() !== "b") return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      setSidebarOpen(!sidebarOpen);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  return (
    <TooltipProvider>
      <div className="flex h-svh w-full overflow-hidden bg-sidebar">
        {drawerOpen && (
          <div
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-background/60 backdrop-blur-[2px]"
          />
        )}

        <aside
          ref={sideNavRef}
          aria-label="Sidebar navigation"
          // Slid off a phone's screen it is still in the page; without this Tab
          // walks every hidden row before reaching anything visible.
          inert={isSmallScreen && !sidebarOpen}
          className={cn(
            // Nothing in the sidebar is text to copy, and a double-click on a
            // row should not paint a selection over it, as in Linear.
            "flex h-full shrink-0 flex-col overflow-hidden bg-sidebar select-none",
            "transition-[width,translate] duration-200 ease-out motion-reduce:transition-none",
            isSmallScreen
              ? cn(
                  "fixed inset-y-0 left-0 z-40 w-[264px] max-w-[85vw] border-e border-border",
                  sidebarOpen ? "translate-x-0" : "-translate-x-full",
                )
              : rail
                ? "w-[52px]"
                : "w-[256px]",
          )}
        >
          <div
            className={cn(
              "flex shrink-0 gap-1",
              rail ? "flex-col items-center py-1.5" : "h-11 items-center px-2",
            )}
          >
            <Link
              to="/"
              onClick={onNavigate}
              className={cn(
                "flex min-w-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                rail ? "size-8 justify-center" : "h-7 px-1.5",
              )}
            >
              <BrandMark
                showWordmark={!rail}
                className="gap-2 [&_img]:size-5 [&>span:last-child]:text-xs"
              />
            </Link>
            <SideNavToggleBtn
              collapsed={!sidebarOpen}
              toggleCollapse={toggleSidebar}
              tooltipSide={rail ? "right" : "bottom"}
              className={rail ? undefined : "ml-auto"}
            />
          </div>

          <div className="no-scrollbar relative flex-1 overflow-y-auto px-2 pt-1 pb-3">
            {/* One provider for every group, so the hover fill travels across the gaps between them. */}
            <NavHighlightProvider className="flex flex-col">
              {navBar.map((group) => (
                <nav key={group.title} aria-label={group.title} className="mt-3 first:mt-0">
                  <div className="flex flex-col gap-px">
                    {group.items.map((item) => (
                      <NavItem
                        key={item.path}
                        item={item}
                        active={item.path === selectedPath}
                        collapsed={rail}
                        onNavigate={onNavigate}
                      />
                    ))}
                  </div>
                </nav>
              ))}
            </NavHighlightProvider>
          </div>

          <div className={cn("shrink-0 px-2 pb-2", rail && "flex justify-center")}>
            <ThemeToggle rail={rail} />
          </div>
        </aside>

        {/* Content: an inset panel on the sidebar's ground, as in Linear.
            Padding and scrolling belong to whatever is rendered here. */}
        <main
          inert={drawerOpen}
          className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background lg:my-2 lg:mr-2 lg:rounded-lg lg:border lg:border-border lg:shadow-xs"
        >
          {/* With no top bar, a small screen needs its own way to open the drawer. */}
          {isSmallScreen && !sidebarOpen && (
            <SideNavToggleBtn
              collapsed
              toggleCollapse={toggleSidebar}
              tooltipSide="right"
              className="fixed top-2 left-2 z-20 border border-border bg-background shadow-xs"
            />
          )}
          {children}
        </main>
      </div>
    </TooltipProvider>
  );
}

/** The light/dark switch at the foot of the sidebar: a row when expanded, an icon on the rail. */
function ThemeToggle({ rail }: { rail: boolean }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const label = dark ? "Light mode" : "Dark mode";
  const Icon = dark ? RiSunLine : RiMoonLine;

  const button = (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light appearance" : "Switch to dark appearance"}
      className={cn(
        "flex items-center rounded-md text-xs/relaxed text-muted-foreground outline-none transition-[background-color,color] duration-150 ease-out",
        "hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 [&_svg]:size-4 [&_svg]:shrink-0",
        rail ? "size-8 justify-center" : "h-7 w-full gap-2 px-2",
      )}
    >
      <Icon />
      {!rail && <span className="truncate">{label}</span>}
    </button>
  );

  if (!rail) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
