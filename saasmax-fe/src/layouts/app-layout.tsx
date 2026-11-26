import { Outlet } from "react-router-dom";

import SideNav from "@ds/shell/side-nav";
import { NAV } from "@/config/nav";
import { useRouteScroll } from "@/hooks/use-route-scroll";

/** Every page: the sidebar shell around a scrolling content column. */
export default function AppLayout() {
  // Each page opens at the top, not where the last one was scrolled to.
  const scroller = useRouteScroll<HTMLDivElement>();
  return (
    <SideNav navBar={NAV}>
      <div ref={scroller} className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </SideNav>
  );
}
