# Data Explorer

Ask questions about NYC taxi trips in plain English and get a short answer, a chart and the SQL behind it, while new trips keep streaming in.

**Live demo:** https://web-production-0ec62bb1.up.railway.app (hosted on Railway; the chat allows 5 questions a minute per visitor)

## Setup

Requirements: Docker.

```bash
# 1. Add your Anthropic key (needed for the chat only)
cp saasmax-be/.env.example saasmax-be/.env      # then set ANTHROPIC_API_KEY=sk-ant-...

# 2. Start everything
docker compose up --build
down : docker compose down

# 3. Start the live stream (second terminal, once step 2 has finished loading)
docker compose --profile stream up producer
down : docker compose --profile stream down -v
```

Open http://localhost:5173. On first start a `setup` service creates the tables, downloads the January 2024 trips file and loads it (about 1-2 minutes).

**The dashboard numbers only move after step 3.** The producer skips the already-loaded trips for about 30 s, then streams the rest of the month at 500 rows/s; the dashboard picks up new trips every 5 s.

Local development without Docker for the apps: see [ARCHITECTURE.md](ARCHITECTURE.md#running).

## How it works

```
producer ──▶ SQS (ElasticMQ) ──▶ worker ──▶ ClickHouse ◀── API ◀── React app
                  └─ dead-letter queue                     └──▶ Claude
```

- **Data:** NYC yellow taxi trips, January 2024 (2.96M rows). Jan 1-24 is loaded at start (2.18M valid trips); Jan 25-31 is replayed as the live stream.
- **Bad rows** (negative fares, zero or 100+ mile distances, dropoff before pickup, pickups outside the month, missing fields) are rejected and logged, never fatal: 94,701 in this file.
- **Ingestion:** the producer sends 100-row batches at a configurable rate, with some duplicates and broken rows on purpose. The worker inserts the valid rows. A failed batch is retried with backoff (2, 4, 8, 16, 32 s), then moved to the dead-letter queue. Uses the AWS SDK; pointing it at real SQS is a config change.
- **Idempotency:** there's no trip ID in the data, so `trip_id` is a hash of vendor, pickup/dropoff time and zone, distance and fare. Replaying a batch never creates duplicates.
- **AI layer:** Claude Haiku 5.5 must call one of two tools, `run_sql` or `cannot_answer`, with strict JSON schemas. The SQL is checked, run, and summarised, and the answer streams to the chat page (summary, chart, SQL).
- **Guardrails, two layers:** our code allows only one `SELECT` on the exposed tables and adds `LIMIT 1000`. The query then runs as a read-only ClickHouse user that can only read the exposed columns, with a 5 s and 1,000-row limit it can't change. Unsafe or off-topic questions get a clear "can't answer" or "blocked" reply.
- **Eval:** 26 questions run through the real API and graded in code (`pnpm eval`). 15 must be answered with the right value, 11 must be refused (unsafe, off-topic, prompt injection, hidden data). Result: 26/26.

## Database: ClickHouse

**Why:** every question here reads a few columns across millions of rows, and data keeps arriving. ClickHouse stores data by column, so it reads only what a query needs, and it takes continuous inserts. Its read-only users and row/time limits also back up the AI guardrails.

**Why not the others:** Postgres reads whole rows, which is slower for this kind of analytics. DuckDB allows only one writer, and the API and worker are separate processes.

**Limits and trade-offs:**
- Duplicates are removed by background merges, not on insert. Queries use `FINAL` to stay correct in the meantime, which costs extra reading while unmerged data exists.
- Fetching or updating single rows is slow; this app doesn't need it.
- Revenue is gross: refunds and disputes (negative fares) are dropped as bad rows.

## Optimised query: top 10 pickup zones by revenue

The query returned 10 rows but added up all 2.18M trips on every request.

**What helped: pre-aggregation.** A small table, `zone_daily`, holds totals per day and pickup zone (~5.3k rows) and is rebuilt from the trips every minute. The query now adds up those totals.

|        | Time  | Rows read |
| ------ | ----- | --------- |
| Before | 37 ms | 2,184,029 |
| After  | 3 ms  | 5,576     |

Same result. Trade-off: the totals can be up to a minute old.

## Cost and scale notes

Measured with the eval on Claude Haiku 5.5 ($0.10 / $0.50 per 1M input / output tokens).

**Tokens per question:** about 2,000 input and 260 output for an answered question (2 Claude calls); about 1,800 input and 100 output for a refused one (1 call).

**One change that cuts cost: prompt caching.** About 1,600 of the input tokens (the tool definitions and the schema prompt) are the same on every question. Caching them means later questions pay 10% of the price for that part.

|        | Eval score | Cost per answered question |
| ------ | ---------- | -------------------------- |
| Before | 26/26      | $0.000334                  |
| After  | 26/26      | $0.000189 (-43%)           |

**Monthly cost for 1 million questions:** about **$180** for Claude (assuming 90% answered, 10% refused, cache warm), plus roughly $150-200 for hosting (ClickHouse VM, API and worker, SQS). About $330-380 in total.

**What breaks first at 100x:**
- **100x ingestion rate:** the inserts. One insert per 100-row batch would be ~500 small inserts a second, which ClickHouse refuses ("too many parts"). Fix: batch into one large insert per second per worker, run more workers.
- **100x data:** AI-written SQL that scans the raw table would hit the 5 s limit, and the per-minute rebuild of `zone_daily` would get expensive. Fix: more pre-aggregated tables for the AI, remove duplicates before insert so reads can skip `FINAL`, and update `zone_daily` incrementally.
- **100x questions:** cost grows linearly and the API rate limit becomes the cap. Fix: cache answers to repeated questions for a minute.

## What I'd do with more time

- Remove duplicates in the worker before insert, so queries can skip `FINAL` and `zone_daily` can update on every insert.
- Batch inserts in the worker for higher ingestion rates.
- More pre-aggregated tables for the AI (hourly and daily totals).
- Follow-up questions in the chat (each question is currently answered on its own).
- A script to send dead-letter batches back to the queue once the problem is fixed.
