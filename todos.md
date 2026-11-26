0. Setup (about 15 min)

- git init and a first commit, then commit after each phase.
- Add a docker-compose.yml with only the database and ElasticMQ for now. The API, worker and web services come later.

1. Explore the dataset

- Download one month of yellow taxi trips (Parquet) and taxi_zone_lookup.csv.
- Look at the columns, the row count, and the problem rows: negative fares, zero distances, dates outside the month, nulls.
- Decide two things and write them down:
  - What counts as a bad row, so it gets rejected.
  - Which fields make up the trip ID. There is no unique ID, so hash pickup time, dropoff time, pickup/dropoff zones, vendor, fare and distance. This hash is your idempotency key.

2. Choose the database, then load the data

- My recommendation is ClickHouse. It's built for fast analytics over millions of rows and takes continuous inserts well. ReplacingMergeTree keyed on the trip ID removes duplicates, and settings like read-only mode, max_execution_time and max_result_rows give you guardrails built into the database.
  - Postgres or TimescaleDB is the safer, more familiar choice, but slower for this kind of query.
  - DuckDB is awkward here: it allows only one writer, and you'll have two processes (API and worker).
- Write the schema (a trips table and a zones table) and choose the sort key.
- Write load-initial.ts: read the Parquet file, load most of the month, and keep the rest for the live stream.
- Note why you chose the database and what its limits are. That goes in the README.

3. A first API endpoint, shown on screen

- GET /api/stats returns the trip count, the latest pickup time and a few totals.
- Swap the dashboard's sample data for the real numbers.
- This proves the whole chain works: database → API → lib/api.ts → page.

4. The three queries, and optimizing one

- Average distance and fare by hour of day; top 10 pickup zones by revenue; day-over-day trip count and % change.
- Add an API endpoint for each and draw them as dashboard charts.
- Pick one query and measure it: time and rows read, before and after a change (sort key, partition or pre-aggregation). Save the numbers for the README.

5. Live ingestion pipeline

- Producer script: replays the remaining rows at N rows/second in small batches to SQS (ElasticMQ). It deliberately includes duplicates and malformed rows.
- Worker: reads batches, validates each row (bad ones are logged and skipped, not fatal) and inserts the good ones. Duplicates are handled by the trip ID.
- Retries with backoff, plus a dead-letter queue (a redrive policy on the queue) for batches that keep failing.
- Test it: replay the same batch twice and confirm the row count doesn't change. Kill the database while it's running and confirm batches retry, then land in the DLQ.
- Have the dashboard refresh its stats every few seconds so you can see live data arriving.

6. AI query layer (backend)

- Choose an LLM: a free API tier, or Ollama for a local model.
- Give the model the schema (only the columns you want to expose) and a run_sql tool that returns structured output.
- Guardrails before the query runs:
  - SELECT only.
  - Only allowed tables and columns.
  - A forced LIMIT.
  - A time limit.
  - A clear reply when the query is invalid, unsafe or can't be answered from the data.
- Run the query, have the LLM write a short summary, and stream everything over SSE as sql → rows → summary tokens → done. streamPost on the frontend already parses this.
- Log the token count for every question, for phase 8.

7. Chat page (frontend)

- Add pages/explorer: a question box and a message list.
- Each answer shows the streamed text, the generated SQL and a chart of the rows.
- Handle the loading, error, empty-result and blocked-query states.

8. Cost and scale notes

- Average tokens per question, taken from your logs.
- One way to cut cost, such as caching repeated questions or trimming the schema in the prompt, with the estimated saving.
- A monthly cost for 1M questions, with your assumptions stated.
- What breaks first at 100x the data or ingestion rate, and what you'd change.

9. Wrap-up

- Make docker compose up run everything, and test it from a fresh clone.
- Write the README: setup, how to start the stream, database choice and trade-offs, the before/after numbers, cost and scale notes, what you'd do with more time.
- Deploy, or record a 3–5 minute video showing live ingestion, a few questions answered and a guardrail blocking an unsafe query.