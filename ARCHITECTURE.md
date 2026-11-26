# Architecture

Two apps, each runnable on its own:

| app | what | entry | port |
| --- | --- | --- | --- |
| `saasmax-fe/` | the web app (React) | `src/main.tsx` | 5173 |
| `saasmax-be/` | the API (Express) | `src/server.ts` | 5000 |

There is no login, no database and no queue yet. What's here is the skeleton the Data Explorer
assignment builds on.

## How a request flows

```
Browser                                   API (saasmax-be)
───────                                   ────────────────
page component
  └─ lib/api.ts  apiGet / apiPost ──HTTP──▶ server.ts      starts the app
                 streamPost (SSE)          app.ts          request log → CORS → JSON body
                                             └─ /api ──▶   rate limit (600/min per IP)
                                                 routes/index.ts   picks the route
                                                   └─ validate(zod)   bad input → 400
                                                   └─ controller      does the work
                                                 middlewares/error-handler.ts   any throw → JSON error
```

Every API response has one shape, and `lib/api.ts` on the frontend relies on it:

```jsonc
{ "success": true,  "data": { … } }                          // 2xx
{ "success": false, "message": "…", "code": "NOT_FOUND" }     // 4xx / 5xx
```

- In a controller, `throw new HttpError(404, "Trip not found", "NOT_FOUND")` for an expected
  failure. Anything else thrown becomes a 500.
- On the frontend, every failure is an `ApiError` with `status` and `code`. If the API can't be
  reached, `code` is `"NETWORK"`.
- **Streaming** (for LLM answers): the API writes server-sent events
  (`event: <name>\ndata: <json>\n\n`), and `streamPost(path, body, onEvent)` calls
  `onEvent(name, data)` for each one as it arrives. `src/lib/api.test.ts` shows exactly what it
  parses.

## Frontend in one screen

```
main.tsx → App.tsx (ThemeProvider, RouterProvider, Toaster)
             └─ routes/index.tsx
                  └─ layouts/app-layout.tsx   = SideNav (from @ds/shell/side-nav) + scrolling <Outlet/>
                       └─ pages/dashboard/page.tsx
```

- **Pages** live in `src/pages/<name>/page.tsx`. Adding one means adding a route in
  `routes/index.tsx` and a sidebar item in `config/nav.tsx`.
- **Look and feel** comes only from `@ds/…` (`src/design-systems/skita/`): components, layout,
  icons, toasts and theme. Pages don't set their own padding, colours or icon library. See
  `src/design-systems/README.md`.
- **State** is local React state. There is no global store. The theme lives in
  `components/theme-provider.tsx` (`useTheme()`), and the sidebar's open/closed state in
  `hooks/use-sidebar.ts`.

## Where the assignment's pieces would go

Suggested, not built yet:

```
docker-compose.yml          database, ElasticMQ (SQS), api, worker, web

saasmax-be/src/
  server.ts                 API (exists)
  worker.ts                 SQS consumer: retries with backoff, dead-letter queue, idempotent insert
  db/                       database client, schema/DDL, the three analytics queries
  ingest/                   row validation, trip-id hash (for idempotency), batch → insert
  query/                    question → LLM (tool call) → SQL guardrails → run → summary (SSE)
  routes/query.routes.ts    POST /api/query (streamed)
saasmax-be/scripts/
  load-initial.ts           first bulk load of the Parquet file
  producer.ts               replays the rest to SQS at N rows/s, with duplicates and bad rows

saasmax-fe/src/pages/explorer/
  page.tsx                  chat: question box, streamed answer, SQL shown, chart, errors/empty
```

The API and the worker share `db/` and `lib/`, but they're separate processes (`server.ts`,
`worker.ts`). `app.ts` builds the Express app without opening a port, so tests and other entry
points can import it.

## Checks

| | frontend (`saasmax-fe`) | backend (`saasmax-be`) |
| --- | --- | --- |
| types | `pnpm typecheck` | `pnpm typecheck` |
| lint | `pnpm lint` | (prettier: `pnpm format`) |
| tests | `pnpm test` (`lib/api.test.ts`) | `pnpm test` (`app.test.ts`) |
| build | `pnpm build` | `pnpm build` |
