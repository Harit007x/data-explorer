# Architecture

How the code is organised and how the pieces talk to each other. The README covers setup, design
choices and the numbers.

## Processes

```
                         ┌──────────────┐  streamed batches   ┌────────────┐
 Parquet file ─────────▶ │   producer   │ ──────────────────▶ │ SQS queue  │──(5 failed tries)──▶ DLQ
                         └──────────────┘    (ElasticMQ)      └─────┬──────┘
                                                                    │
                         ┌──────────────┐   valid rows              ▼
                         │    setup     │──────────┐        ┌──────────────┐
                         │ (runs once)  │          ├──────▶ │  ClickHouse  │ ◀── zone_daily (rebuilt every minute)
                         └──────────────┘          │        └──────┬───────┘
                                          ┌────────┴─────┐         │ read-only user "explorer"
                                          │    worker    │         │ (SQL written by the AI)
                                          └──────────────┘         │
 Browser (web) ──HTTP / SSE──▶ api ────────────────────────────────┘
                                └──▶ Claude (SQL + summary)
```

| Process | Entry | What it does |
| --- | --- | --- |
| `api` | `saasmax-be/src/server.ts` | Dashboard endpoints and the chat endpoint |
| `worker` | `saasmax-be/src/worker.ts` | Takes batches off the queue, checks each row, inserts the valid ones; retries with backoff |
| `setup` | `saasmax-be/src/scripts/setup.ts` | First run only: tables, read-only user, zones, download, initial load (skips what's done) |
| `producer` | `saasmax-be/src/scripts/producer.ts` | Replays Jan 25-31 to the queue at `ROWS_PER_SECOND`, with some duplicates and broken rows |
| `web` | `saasmax-fe/src/main.tsx` | The React app: dashboard and chat |

The API and the worker are separate processes so ingestion never slows down requests; they share
`src/lib/` (ClickHouse, SQS, Parquet, config) and `src/ingest/trip.ts` (row rules + trip ID).

## Backend (`saasmax-be/src/`)

```
server.ts / app.ts      start the API / build the Express app (request log → CORS → JSON → rate limit → routes)
routes/index.ts         every /api route
controllers/            stats, insights (the 3 queries), query (the chat, streamed)
query/                  schema.ts (exposed tables and columns) · guardrails.ts (SQL checks) · llm.ts (Claude calls)
ingest/trip.ts          clean a row, check the row rules, make the trip ID
lib/                    clickhouse.ts · sqs.ts · parquet.ts · config.ts · rate-limit.ts · http.ts
db/schema.sql           tables, the zone_daily view, llm_log, the read-only "explorer" user
worker.ts               the queue consumer
scripts/                setup, load-initial, producer, eval
eval/                   eval cases and grader (pnpm eval)
```

**Every API response has one shape**, and `lib/api.ts` on the frontend relies on it:

```jsonc
{ "success": true,  "data": { … } }                          // 2xx
{ "success": false, "message": "…", "code": "NOT_FOUND" }     // 4xx / 5xx
```

In a controller, `throw new HttpError(404, "…", "NOT_FOUND")` for an expected failure; anything else
thrown becomes a 500. Input is validated with zod (`validate()`), a failure is a 400.

**The chat** (`POST /api/query`) streams server-sent events instead: `sql` → `rows` → `summary` (many)
→ `done`, or `blocked` / `cannot_answer` / `error`. Flow: Claude call 1 picks `run_sql` or
`cannot_answer` → `checkSql()` (layer 1) → run as `explorer` (layer 2: read-only, column grants,
5 s and 1,000 rows) → Claude call 2 streams the summary → one row in `llm_log`. Limited to 5 questions
per minute per visitor.

## Frontend (`saasmax-fe/src/`)

```
main.tsx → App.tsx (ThemeProvider, RouterProvider, Toaster)
             └─ routes/index.tsx
                  └─ layouts/app-layout.tsx   = SideNav + scrolling <Outlet/>
                       ├─ pages/dashboard/page.tsx   tiles, 2 charts, top zones table
                       └─ pages/explorer/page.tsx    the chat
```

Data flows through three layers, each talking only to the one below:

```
page  →  hook (hooks/use-*.ts: loading, error, refresh)  →  service (services/*.service.ts: endpoint + types)  →  lib/api.ts (HTTP)
```

- `useApi(fetcher, refreshMs)` loads once and again every 5 s on the dashboard, so streamed trips show up.
- `useChat()` keeps the chat, fills each answer in as its events arrive, and saves it in the browser.
- `streamPost()` in `lib/api.ts` reads server-sent events from a POST; `lib/api.test.ts` shows what it parses.
- **Pages** live in `src/pages/<name>/page.tsx`: add a route in `routes/index.tsx` and a sidebar item in `config/nav.tsx`.
- **Look and feel** comes only from `@ds/…` (`src/design-systems/skita/`): components, layout, icons, toasts, theme.

## Running

| | How |
| --- | --- |
| Everything | `docker compose up --build` (+ `docker compose --profile stream up producer`) |
| Live demo | Railway, one service per process (see the README's Deployment section) |
| Local development | `docker compose up -d clickhouse elasticmq`, then `pnpm db:setup`, `pnpm dev`, `pnpm worker`, `pnpm producer` in `saasmax-be`, and `pnpm dev` in `saasmax-fe` |

## Checks

| | frontend (`saasmax-fe`) | backend (`saasmax-be`) |
| --- | --- | --- |
| types | `pnpm typecheck` | `pnpm typecheck` |
| lint | `pnpm lint` | (prettier: `pnpm format`) |
| tests | `pnpm test` (`lib/api.test.ts`) | `pnpm test` (app, SQL guardrails, eval grader) |
| AI eval | | `pnpm eval` (26 questions through the real API; needs `pnpm dev`) |
| build | `pnpm build` | `pnpm build` |
