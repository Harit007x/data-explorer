import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Page layout: how a screen is framed, divided and titled.
 *
 * The full width of the content panel with a small page padding, sections
 * stacked 24px apart, and blocks of content as cards (a hairline border, an 8px corner, a soft
 * shadow). Pages compose these instead of carrying padding or frame classes of
 * their own, so every page is framed the same way.
 */

/** The page frame. `full` uses the whole content width (a dashboard); `narrow` is a centred reading column (a form). */
export function Page({
  width = "full",
  className,
  children,
}: {
  width?: "full" | "narrow";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="p-4 lg:p-5">
      <div
        className={cn(
          "w-full",
          width === "narrow" ? "mx-auto max-w-2xl" : "flex flex-col gap-6",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** A group of a full-width page: a title row, a row of tiles. */
export function PageSection({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-4">{children}</section>;
}

/** A page's opening line with its controls beside it, for pages without a subtitle (a dashboard greeting). */
export function PageTitle({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h1 className="font-heading text-lg font-medium text-foreground">{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/** A grid of tiles (KPIs): two up on a tablet, four on a wide screen. */
export function TileGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

/** Panels side by side: a wide one and a narrow one from `xl`, stacked below. Each is its own card. */
export function PanelRow({ children }: { children: ReactNode }) {
  return <section className="grid gap-3 xl:grid-cols-[3fr_2fr]">{children}</section>;
}

/** A titled block of content — a chart, a table — as a card, with optional controls on its title row. */
export function Panel({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const heading = <h2 className="font-heading text-sm font-medium">{title}</h2>;
  return (
    // --panel-surface: the colour behind the panel's content, for anything
    // drawn in "the background" — the seams between stacked chart bars. Here
    // that is the card.
    <section className="flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-sm [--panel-surface:var(--card)]">
      {actions ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {heading}
          {actions}
        </div>
      ) : (
        // The height of a title row WITH controls, so panels side by side keep
        // their content on one line.
        <div className="flex h-9 items-center sm:h-7">{heading}</div>
      )}
      {children}
    </section>
  );
}

/** One headline number and what it counts. */
export function Metric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-3xs font-medium tracking-wider text-muted-foreground uppercase tabular-nums">
        {label}
      </p>
      <p className="mt-1 font-heading text-xl font-medium tabular-nums">{value}</p>
    </div>
  );
}
