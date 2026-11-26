import { type RefObject, useEffect } from "react";

/** Calls `onOutsideClick` on a mouse-down outside `ref`, while `enabled`. */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  onOutsideClick: () => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const onMouseDown = (event: MouseEvent) => {
      // A menu opened from inside `ref` is rendered elsewhere in the page (a portal);
      // a click in it is not a click outside.
      const inPopper =
        event.target instanceof Element &&
        Boolean(event.target.closest("[data-radix-popper-content-wrapper]"));
      if (ref.current && !ref.current.contains(event.target as Node) && !inPopper) {
        onOutsideClick();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [enabled, ref, onOutsideClick]);
}
