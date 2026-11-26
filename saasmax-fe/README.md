# saasmax-fe

The web app: Vite + React 19 + TypeScript, Tailwind CSS 4, React Router 7, Recharts, sonner.
Right now it has the app shell (sidebar, light/dark mode) and an example dashboard. The Data
Explorer chat page goes here.

## Run

Start the API first (`saasmax-be`, http://localhost:5000), then:

```sh
pnpm install
cp .env.example .env
pnpm dev            # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server (port 5173, fixed: the API's CORS allows exactly this origin) |
| `pnpm build` | Type-check and build to `dist/` |
| `pnpm preview` | Serve the production build |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | ESLint / TypeScript / vitest |

## Layout

```
src/
  main.tsx                  entry: loads the theme CSS, renders <App>
  App.tsx                   providers: theme, router, toasts
  routes/index.tsx          every page's URL; route-error.tsx is the error screen
  layouts/app-layout.tsx    the sidebar around a scrolling content area
  pages/dashboard/          the example dashboard (sample data in sample-data.ts)
  config/
    app.ts                  the product name
    nav.tsx                 the sidebar's items
  lib/
    api.ts                  apiGet / apiPost / streamPost: the only way to call the API
    utils.ts                cn(): merges Tailwind classes
    platform.ts             mac: whether shortcuts show ⌘ or Ctrl
  hooks/                    use-sidebar, use-click-outside, use-route-scroll
  components/
    theme-provider.tsx      light / dark / system, saved in localStorage
  design-systems/skita/     the design system, imported as @ds/… (see its README)
```

## Adding a page

1. `src/pages/<name>/page.tsx`, framed with `Page` / `PageSection` / `Panel` from `@ds/layout`.
2. A route in `src/routes/index.tsx`.
3. A sidebar item in `src/config/nav.tsx`.
