import * as React from "react"
import { RiArrowRightDownLine, RiArrowRightUpLine } from "@remixicon/react"

import { cn } from "@/lib/utils"

/**
 * A KPI tile, as skita-fe draws it: an uppercase mono label with a green icon
 * chip beside it, the number below, and a caption under that.
 *
 * At most one filled tile per row — it is the single point of emphasis in a
 * view, and two of them means neither works.
 *
 * The label is uppercase mono because it is data *about* the number rather
 * than the number itself. The caption explains the number and never repeats
 * it: "Total active users" under 34, not "34 users".
 *
 * `tone` is accepted and ignored: every chip
 * takes the green tint, and the tiles are told apart by their glyphs. A change
 * against the last period is a status, so it — not the chip — carries colour.
 */
function StatTile({
  label,
  value,
  caption,
  icon,
  filled = false,
  tone: _tone,
  change,
  trend = "up",
  action,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  label: string
  value: React.ReactNode
  /** Under the number. With `change`, the period it is compared against ("vs last month"). */
  caption?: string
  icon?: React.ReactNode
  filled?: boolean
  tone?: string
  /** e.g. "+2.98%". */
  change?: string
  trend?: "up" | "down"
  /** Top-right slot, e.g. a menu button. */
  action?: React.ReactNode
}) {
  void _tone
  const TrendIcon = trend === "up" ? RiArrowRightUpLine : RiArrowRightDownLine
  const footnote = caption ?? (change ? "vs last month" : undefined)

  return (
    <div
      data-slot="stat-tile"
      data-filled={filled || undefined}
      className={cn(
        "flex flex-col gap-3 rounded-lg p-5",
        filled
          ? "bg-primary text-primary-foreground shadow-sm"
          : "border border-border bg-card shadow-sm",
        className
      )}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-3xs font-medium tracking-wider uppercase tabular-nums",
            filled ? "text-primary-foreground/70" : "text-muted-foreground"
          )}
        >
          {label}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {icon && (
            <span
              aria-hidden="true"
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-4",
                filled
                  ? "bg-primary-foreground/12 text-primary-foreground"
                  : "bg-primary/10 text-primary-ink"
              )}
            >
              {icon}
            </span>
          )}
          {action && <div className="-mt-1 -mr-1">{action}</div>}
        </div>
      </div>

      <div>
        <p
          className={cn(
            "font-heading text-xl font-medium tabular-nums",
            filled ? "text-primary-foreground" : "text-foreground"
          )}
        >
          {value}
        </p>
        {(change || footnote) && (
          <p
            className={cn(
              "mt-1 flex items-center gap-1 text-xs",
              filled ? "text-primary-foreground/75" : "text-muted-foreground"
            )}
          >
            {change && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 font-medium tabular-nums",
                  !filled && (trend === "up" ? "text-primary-ink" : "text-destructive")
                )}
              >
                <TrendIcon aria-hidden="true" className="size-3.5" />
                {change}
              </span>
            )}
            {footnote}
          </p>
        )}
      </div>
    </div>
  )
}

export { StatTile }
