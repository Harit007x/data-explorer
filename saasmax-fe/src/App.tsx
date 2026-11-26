import { RouterProvider } from "react-router-dom";

import { ThemeProvider } from "@/components/theme-provider";
import { router } from "@/routes";
import { Toaster } from "@ds/toast";

/** The app's providers: theme (light/dark), the router, and the toast outlet. */
export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
      <Toaster />
    </ThemeProvider>
  );
}
