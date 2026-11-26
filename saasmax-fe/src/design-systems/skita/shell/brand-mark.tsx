import { cn } from "@/lib/utils";
import { APP_NAME } from "@/config/app";

/* The placeholder logo: swap `public/logo.svg` (and `favicon.svg`, a copy of
   it) for your own. It is referenced by URL and never bundled. */
const MARK = "/logo.svg";

/** The typographic lockup: the emblem beside the wordmark. */
export function BrandMark({
  tone = "neutral",
  showWordmark = true,
  className,
}: {
  /**
   * Governs the wordmark only — the emblem is artwork with its own palette.
   */
  tone?: "neutral" | "brand";
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <img
        src={MARK}
        alt=""
        aria-hidden="true"
        width={28}
        height={28}
        draggable={false}
        className="size-7 shrink-0 select-none"
      />
      {showWordmark && (
        <span
          className={cn(
            "truncate font-heading text-sm font-medium",
            tone === "brand" ? "text-primary" : "text-foreground"
          )}
        >
          {APP_NAME}
        </span>
      )}
    </span>
  );
}

export default BrandMark;
