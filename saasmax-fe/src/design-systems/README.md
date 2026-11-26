# Design system (Skita)

Everything visual lives in `skita/`: green on zinc, Geist Mono + Instrument Sans, Remix line
icons, sonner toasts, full-width pages of cards, the content as an inset panel. App code imports
it through the `@ds/…` alias (set in `vite.config.ts`, `vitest.config.ts` and `tsconfig.app.json`).

| file / folder | what |
| --- | --- |
| `theme.css`      | colour tokens (light and dark), fonts, type steps, base styles |
| `ui/*`           | components (button, chart, table, popover, …), shadcn/ui restyled |
| `layout.tsx`     | page framing: `Page`, `PageSection`, `PageTitle`, `TileGrid`, `PanelRow`, `Panel`, `Metric` |
| `shell/*`        | `side-nav` (sidebar, toggle, light/dark switch), `nav-item`, `brand-mark` |
| `icons.tsx`      | the icons pages may use, by meaning (`WarningIcon`, `SearchIcon`, …) |
| `toast.ts`       | `toast(…)` and `<Toaster>` |

## Rules for code outside it

- **Frame pages with `@ds/layout`**, not with padding or card classes of their own.
- **Icons from `@ds/icons`, toasts from `@ds/toast`**, never from the libraries directly. Need a new
  icon? Add it to `icons.tsx`.
- **Size text with the named steps** (`text-subhead`, `text-footnote`, `text-caption`,
  `text-callout`), not `text-xs` / `text-sm`.
- **Colour through the tokens** (`bg-primary`, `text-muted-foreground`, `border-border`, …).
- A new `text-*` / `rounded-*` name in `theme.css` must also be registered in `src/lib/utils.ts`.
- A component you need that isn't in `ui/`: `pnpm dlx shadcn add <name>` (it lands in `ui/`
  per `components.json`), then restyle it to match.
