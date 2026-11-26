import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's stock scales. Every name a design
 * system's theme.css adds to the font-size or radius scale must be registered
 * here, or it misbehaves silently:
 *
 * - An unknown `text-*` reads as a *colour*, so it drops the real colour class
 *   from the same cn() call (a filled button's white label falls back to
 *   inherited black).
 * - Two sizes it does not recognise do not collapse, so a call site's override
 *   (`<Badge className="text-footnote">`) and the component's own size both
 *   reach the markup and CSS source order picks the winner.
 *
 * KEEP IT IN STEP WITH THE `--text-*` AND `--radius-*` STEPS IN
 * src/design-systems/skita/theme.css.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "2xs",
            "3xs",
            // the named steps
            "callout",
            "subhead",
            "footnote",
            "caption",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
