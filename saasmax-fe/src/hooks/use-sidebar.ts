import { useEffect, useState } from "react";

/**
 * The sidebar's open/closed state, and whether the screen is small.
 *
 * Wide screen (matches `minWidth`): the sidebar is open, or collapsed to a rail.
 * Small screen: the sidebar is a drawer, closed until opened.
 * Crossing the breakpoint resets it to that size's default.
 */
export function useSidebar(minWidth: string) {
  const [isSmallScreen, setIsSmallScreen] = useState(() => !window.matchMedia(minWidth).matches);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia(minWidth).matches);

  useEffect(() => {
    const mediaQuery = window.matchMedia(minWidth);
    const onChange = (e: MediaQueryListEvent) => {
      setIsSmallScreen(!e.matches);
      setSidebarOpen(e.matches);
    };
    mediaQuery.addEventListener("change", onChange);
    return () => mediaQuery.removeEventListener("change", onChange);
  }, [minWidth]);

  return { isSmallScreen, sidebarOpen, setSidebarOpen };
}
