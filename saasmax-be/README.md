# saasmax-be

The API: Express 5 + TypeScript. Right now it has a health check and the plumbing every route
uses (validation, errors, rate limit). The Data Explorer features go here.

## Run

```sh
pnpm install
cp .env.example .env
pnpm dev            # http://localhost:5000/api/health
```

| Command | What it does |
| --- | --- |
| `pnpm dev` | API with auto-reload (nodemon watches `src` and `.env`) |
| `pnpm build` / `pnpm start` | Compile to `dist/` / run it |
| `pnpm test` | Unit tests (vitest) |
| `pnpm typecheck` | Type-check, tests included |

## Layout

```
src/
  server.ts                 entry point: loads .env, starts the HTTP server, shuts down cleanly
  app.ts                    builds the Express app: middleware → routes → error handler
  routes/index.ts           every /api route, and the JSON 404
  controllers/              one file per area: what a route does
  middlewares/
    validate.ts             validate(zodSchema): checks body/query/params before the controller
    error-handler.ts        every error → { success: false, message, code }
  lib/
    config.ts               settings from the environment
    http.ts                 HttpError: throw it for an expected failure (404, 400, …)
    rate-limit.ts           limiter(minutes, limit), and the global /api limit
  app.test.ts               the app over HTTP: health, 404, bad JSON
```

## Adding a route

1. Controller in `src/controllers/<area>.controller.ts`: answer `res.json({ success: true, data })`;
   `throw new HttpError(status, message, "CODE")` for an expected failure.
2. Router in `src/routes/<area>.routes.ts`, with `validate(z.object({ body: … }))` on any input.
3. Mount it in `src/routes/index.ts`: `router.use("/<area>", areaRouter)`.
