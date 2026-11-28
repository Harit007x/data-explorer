// POST /api/query - a question in, a streamed answer out.
//
// Events, in order:  sql → rows → summary (many, word by word) → done
// Instead of rows:   blocked (unsafe SQL), cannot_answer (not in the data), error
import Anthropic from "@anthropic-ai/sdk";
import { ClickHouseError } from "@clickhouse/client";
import type { Request, Response } from "express";
import { db, explorerDb } from "../lib/clickhouse";
import { claudeModel } from "../lib/config";
import { checkSql } from "../query/guardrails";
import { askForSql, emptyUsage, summarize } from "../query/llm";

type Status = "answered" | "blocked" | "cannot_answer" | "error";

/** A message the user can act on, without internal details. */
const friendlyError = (err: unknown) => {
  if (err instanceof Anthropic.AuthenticationError)
    return "The AI key is invalid. Check ANTHROPIC_API_KEY.";
  if (err instanceof Anthropic.RateLimitError)
    return "The AI is busy right now. Try again in a moment.";
  if (err instanceof Anthropic.APIError) return `The AI service failed (${err.status}). Try again.`;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
};

export const postQuery = async (req: Request, res: Response) => {
  const { question } = req.body as { question: string };
  const started = Date.now();
  const usage = emptyUsage();
  let status: Status = "error";
  let finalSql = "";
  let resultRows = 0;

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const send = (event: string, data: unknown) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error("The AI isn't set up yet. Add ANTHROPIC_API_KEY to saasmax-be/.env.");
    }
    let failed: { sql: string; error: string } | undefined;

    // Up to 2 tries: if the SQL fails in ClickHouse, Claude gets the error once to fix it.
    for (let attempt = 1; attempt <= 2; attempt++) {
      const plan = await askForSql(question, usage, failed);

      if (plan.kind === "cannot_answer") {
        status = "cannot_answer";
        send("cannot_answer", { reason: plan.reason });
        break;
      }

      finalSql = plan.sql;
      const check = checkSql(plan.sql);
      if (!check.ok) {
        status = "blocked";
        send("blocked", { reason: check.reason, sql: plan.sql });
        break;
      }
      send("sql", { sql: plan.sql, chart: plan.chart });

      let result;
      try {
        result = await (
          await explorerDb.query({ query: check.sql, format: "JSON" })
        ).json<Record<string, unknown>>();
      } catch (err) {
        if (!(err instanceof ClickHouseError)) throw err;
        // The database refused (no rights): treat it as unsafe, don't retry.
        if (err.type === "ACCESS_DENIED") {
          status = "blocked";
          send("blocked", {
            reason: "The query tried to read data that isn't available.",
            sql: plan.sql,
          });
          break;
        }
        if (err.type === "TIMEOUT_EXCEEDED")
          throw new Error("The query took longer than 5 seconds.");
        if (attempt === 2)
          throw new Error("The AI couldn't write a working query for this question.");
        failed = { sql: plan.sql, error: err.message };
        continue;
      }

      resultRows = result.data.length;
      send("rows", {
        columns: (result.meta ?? []).map(c => c.name),
        rows: result.data,
        rowsRead: result.statistics?.rows_read,
      });

      if (resultRows === 0) send("summary", { text: "No trips match this question." });
      else await summarize(question, result.data, usage, text => send("summary", { text }));

      status = "answered";
      break;
    }
  } catch (err) {
    console.error("query failed:", err);
    // "service": the AI service or its key failed (not the model's fault). "query": anything else.
    const kind =
      err instanceof Anthropic.APIError || !process.env.ANTHROPIC_API_KEY ? "service" : "query";
    send("error", { message: friendlyError(err), kind });
  }

  // Tokens and model are sent too, so the eval can measure cost per question.
  send("done", { status, model: claudeModel(), usage: usage });
  res.end();

  const durationMs = Date.now() - started;
  console.log(
    `🤖 ${status} in ${durationMs} ms, tokens ${usage.input} in / ${usage.output} out / ${usage.cacheRead} cached`
  );
  await db
    .insert({
      table: "llm_log",
      format: "JSONEachRow",
      values: [
        {
          question,
          status,
          sql: finalSql,
          result_rows: resultRows,
          input_tokens: usage.input,
          output_tokens: usage.output,
          cache_read_tokens: usage.cacheRead,
          cache_write_tokens: usage.cacheWrite,
          duration_ms: durationMs,
          model: claudeModel(),
        },
      ],
    })
    .catch(err => console.error("couldn't save llm_log:", err));
};
