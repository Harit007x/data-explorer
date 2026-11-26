import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "motion/react";

import { cn } from "@/lib/utils";
import type { NavItem as NavItemConfig } from "@/config/nav";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ds/ui/tooltip";

/**
 * Sidebar rows in skita-fe's treatment (components/menu-item.tsx there): the
 * selected row takes a green tint with primary ink, idle rows are muted, and
 * one hover fill glides from row to row.
 *
 * Two surfaces, animated differently on purpose. The selected scrim does NOT
 * travel: choosing an item is a decision, and a scrim flying in from the old
 * item read as the old selection chasing the click, so selection cross-fades.
 * The hover fill is the one that moves — a single element shared by
 * `layoutId` that follows the pointer (or keyboard focus). Entering the list
 * from outside, it fades in under the pointer rather than travelling from
 * wherever it was last seen; over the selected row it hides.
 *
 * Layering is across the whole list: the hover fill at z-0, the selected
 * scrim at z-1, every icon and label at z-10, so a fill in flight passes
 * behind the selected scrim and behind every word it crosses. Both need to
 * know about every row at once, so the list owns this state
 * (`NavHighlightProvider`) and rows read it from context. A row outside a
 * provider paints its own backgrounds instead.
 */
type Highlight = {
  hoverId: string;
  /** The row under the pointer, or null when the pointer is outside the list. */
  lit: string | null;
  /** Where the hover fill currently sits, lit or not. */
  at: string | null;
  /** Whether the last move came from another row (glide) or from outside (appear). */
  glide: boolean;
  light: (key: string) => void;
};

const NavHighlight = createContext<Highlight | null>(null);

/** Unhurried: faster, the fill arrived before the eye followed it and read as a flicker. */
const HOVER_GLIDE = { type: "spring", bounce: 0.12, duration: 0.55 } as const;
/** How long a selection takes to hand over from the old item to the new one. */
const SELECT_FADE = { duration: 0.3, ease: "easeOut" } as const;

export function NavHighlightProvider({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const hoverId = useId();
  const [lit, setLit] = useState<string | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [glide, setGlide] = useState(false);
  // Read through a ref so `light` stays stable and decides glide-or-appear
  // without a state updater that has side effects.
  const litRef = useRef<string | null>(null);

  const light = useCallback((key: string) => {
    setGlide(litRef.current !== null);
    litRef.current = key;
    setLit(key);
    setAt(key);
  }, []);

  const clear = useCallback(() => {
    litRef.current = null;
    setLit(null);
  }, []);

  const value = useMemo(
    () => ({ hoverId, lit, at, glide, light }),
    [hoverId, lit, at, glide, light],
  );

  return (
    // `reducedMotion="user"`: anyone who asked for less motion gets the fill
    // simply landing on its row. Fades are kept.
    <MotionConfig reducedMotion="user">
      <NavHighlight.Provider value={value}>
        <div
          className={className}
          onMouseLeave={clear}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) clear();
          }}
        >
          {children}
        </div>
      </NavHighlight.Provider>
    </MotionConfig>
  );
}

function NavSurfaces({ rowKey, selected }: { rowKey: string; selected: boolean }) {
  const highlight = useContext(NavHighlight);
  if (!highlight) return null;
  return (
    <>
      {highlight.at === rowKey && (
        <motion.span
          aria-hidden
          layoutId={highlight.hoverId}
          initial={false}
          animate={{ opacity: highlight.lit === rowKey && !selected ? 1 : 0 }}
          transition={{
            layout: highlight.glide ? HOVER_GLIDE : { duration: 0 },
            opacity: { duration: 0.25 },
          }}
          className="absolute inset-0 z-0 rounded-md bg-muted"
        />
      )}
      {/* `initial={false}`: the item a page loads on is simply selected; only a change fades. */}
      <AnimatePresence initial={false}>
        {selected && (
          <motion.span
            key="selected"
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={SELECT_FADE}
            className="absolute inset-0 z-[1] rounded-md bg-primary/10"
          />
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * A sidebar row. In the rail the label moves to a tooltip and an `sr-only`
 * copy keeps the link named for anyone not looking at it.
 */
export function NavItem({
  item,
  active,
  collapsed = false,
  onNavigate,
}: {
  item: NavItemConfig;
  active: boolean;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const highlight = useContext(NavHighlight);
  const hover = highlight
    ? { onMouseEnter: () => highlight.light(item.path), onFocus: () => highlight.light(item.path) }
    : {};

  const link = (
    <Link
      to={item.path}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      {...hover}
      className={cn(
        "relative flex items-center rounded-md text-xs/relaxed outline-none transition-[background-color,color] duration-150 ease-out select-none",
        "focus-visible:ring-2 focus-visible:ring-ring/30 [&_svg]:size-4 [&_svg]:shrink-0",
        collapsed ? "mx-auto size-8 justify-center" : "h-7 w-full gap-2 px-2",
        active ? "font-medium text-primary-ink" : "text-muted-foreground hover:text-foreground",
        // Outside a provider there is no moving fill, so the row paints its own.
        !highlight && (active ? "bg-primary/10" : "hover:bg-muted"),
      )}
    >
      <NavSurfaces rowKey={item.path} selected={active} />
      {item.icon && (
        <span className="relative z-10 flex size-4 shrink-0 items-center justify-center">
          {item.icon}
        </span>
      )}
      {collapsed ? (
        <span className="sr-only">
          {item.title}
          {item.count ? ` (${item.count})` : ""}
        </span>
      ) : (
        <span className="relative z-10 flex-1 truncate">{item.title}</span>
      )}
      {!collapsed && item.badge && (
        <span className="relative z-10 rounded-sm bg-primary/15 px-1.5 py-0.5 text-3xs font-medium tracking-wider text-primary-ink uppercase">
          {item.badge}
        </span>
      )}
      {Boolean(item.count) &&
        (collapsed ? (
          <span aria-hidden className="absolute top-1 right-1 z-10 size-1.5 rounded-full bg-primary" />
        ) : (
          <span className="relative z-10 rounded-full bg-primary/15 px-1.5 text-3xs font-medium text-primary-ink tabular-nums">
            {item.count}
          </span>
        ))}
    </Link>
  );

  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {item.title}
      </TooltipContent>
    </Tooltip>
  );
}
