import { lazy, Suspense } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";

import AppLayout from "@/layouts/app-layout";
import RouteError from "@/routes/route-error";

// Charts (recharts) are the heaviest dependency: load them with the page that uses them.
const DashboardPage = lazy(() => import("@/pages/dashboard/page"));
const ExplorerPage = lazy(() => import("@/pages/explorer/page"));

/** Every page, inside the sidebar layout. Add a page: a route here and an item in config/nav.tsx. */
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { path: "/", element: <Navigate to="/dashboard" replace /> },
      {
        path: "/dashboard",
        element: (
          <Suspense fallback={null}>
            <DashboardPage />
          </Suspense>
        ),
      },
      {
        path: "/explorer",
        element: (
          <Suspense fallback={null}>
            <ExplorerPage />
          </Suspense>
        ),
      },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
