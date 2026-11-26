import { isRouteErrorResponse, useRouteError } from "react-router-dom";
import { WarningIcon } from "@ds/icons";

import BrandMark from "@ds/shell/brand-mark";
import { Button } from "@ds/ui/button";

/** The router's error screen: shown when a page throws or fails to load. */
export default function RouteError() {
  const error = useRouteError();
  if (!isRouteErrorResponse(error)) console.error(error);
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : null;

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-4 py-6">
      <div className="flex w-full max-w-md flex-col gap-4">
        <BrandMark />
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground">
          <div className="flex items-center gap-2">
            <WarningIcon className="size-5 text-destructive" />
            <h1 className="font-heading text-base font-medium">Something went wrong</h1>
          </div>
          <p className="text-subhead/relaxed text-muted-foreground">
            This page hit an error. Reloading usually fixes it.
          </p>
          {detail && (
            <p className="break-words rounded-md bg-muted/60 p-2.5 font-mono text-footnote text-muted-foreground">
              {detail}
            </p>
          )}
          <div className="flex justify-end">
            <Button size="sm" onClick={() => window.location.reload()}>
              Reload
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
