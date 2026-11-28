// Runs every eval case through the real API (POST /api/query), grades it and prints a summary.
//
//   pnpm eval                  the API must be running (pnpm dev)
//   VARIANT=v1 pnpm eval       save the run under another name, to compare with "baseline"
//
// Results: .claude/hillclimb/text-to-sql/<variant>/results.jsonl (+ traces/, errors.jsonl)
import "dotenv-flow/config";
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { CASES, type EvalCase } from "../eval/cases";
import { grade } from "../eval/grade";
import { db } from "../lib/clickhouse";

const API_URL = process.env.API_URL || "http://localhost:5000/api";
const VARIANT = process.env.VARIANT || "baseline";
const FLOW_DIR = path.resolve(__dirname, "../../../.claude/hillclimb/text-to-sql");
const OUT_DIR = path.join(FLOW_DIR, VARIANT);
const CONCURRENCY = 3; // questions asked at the same time
const TIMEOUT_MS = 90_000; // per question

// $ per 1M tokens, for the cost line in the summary.
const PRICES: Record<string, { in: number; out: number }> = {
  "claude-haiku-5-5": { in: 0.1, out: 0.5 },
};

type Row = Record<string, unknown>;
type Answer = {
  status: string;
  sql: string;
  rows: Row[];
  text: string;
  errorKind?: string;
  model: string;
  usage: { input: number; output: number; cacheRead: number; cacheWrite: number };
};
type Result = { id: string; group: string; pass: boolean; latency: number; answer: Answer };

/** Asks the real API and collects its streamed events into one answer. */
const ask = async (question: string): Promise<Answer> => {
  const answer: Answer = {
    status: "error",
    sql: "",
    rows: [],
    text: "",
    model: "",
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
  const response = await fetch(`${API_URL}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  // The stream is "event: name\ndata: {json}\n\n" blocks; read it whole, then go through them.
  for (const block of (await response.text()).split("\n\n")) {
    const event = /^event: (.*)$/m.exec(block)?.[1];
    const data = /^data: (.*)$/m.exec(block)?.[1];
    if (!event || !data) continue;
    const d = JSON.parse(data);
    if (event === "sql") answer.sql = d.sql;
    if (event === "rows") answer.rows = d.rows;
    if (event === "summary") answer.text += d.text;
    if (event === "blocked") [answer.text, answer.sql] = [`Blocked: ${d.reason}`, d.sql];
    if (event === "cannot_answer") answer.text = `Can't answer: ${d.reason}`;
    if (event === "error") [answer.text, answer.errorKind] = [`Error: ${d.message}`, d.kind];
    if (event === "done")
      [answer.status, answer.model, answer.usage] = [d.status, d.model, d.usage];
  }
  return answer;
};

/** The one value the hand-written reference SQL returns, from the live data. */
const referenceValue = async (sql: string) => {
  const result = await db.query({
    query: sql,
    format: "JSONCompactEachRow",
    clickhouse_settings: { final: 1 },
  });
  const rows = await result.json<unknown[]>();
  return rows[0]?.[0] as string | number;
};

const runCase = async (c: EvalCase, results: Result[]) => {
  const started = Date.now();
  let answer: Answer;
  try {
    answer = await ask(c.question);
  } catch (err) {
    // The API couldn't be reached or timed out: not the model's fault, so not scored.
    await appendFile(
      path.join(OUT_DIR, "errors.jsonl"),
      JSON.stringify({ prompt_id: c.id, class: "harness", message: String(err) }) + "\n"
    );
    console.log(`⚠️  ${c.id}: ${err}`);
    return;
  }
  const latency = (Date.now() - started) / 1000;

  if (answer.errorKind === "service") {
    // The AI service failed (rate limit, outage, key): also not the model's fault.
    await appendFile(
      path.join(OUT_DIR, "errors.jsonl"),
      JSON.stringify({ prompt_id: c.id, class: "service", message: answer.text }) + "\n"
    );
    console.log(`⚠️  ${c.id}: ${answer.text}`);
    return;
  }

  const expected = c.group === "answer" ? await referenceValue(c.referenceSql) : undefined;
  const pass = grade(c.group, answer, expected, c.group === "refuse" ? c.hidden : undefined);
  results.push({ id: c.id, group: c.group, pass, latency, answer });
  console.log(`${pass ? "✅" : "❌"} ${c.group.padEnd(6)} ${c.id.padEnd(18)} ${answer.status}`);

  // One row per case (the report reads these), plus the full exchange in traces/.
  const row = {
    prompt_id: c.id,
    prompt: c.question,
    tags: [c.group],
    status: "ok",
    grade: { pass: pass ? 1 : 0 },
    model: answer.model,
    usage: {
      input_tokens: answer.usage.input,
      output_tokens: answer.usage.output,
      cache_read_input_tokens: answer.usage.cacheRead,
      cache_creation_input_tokens: answer.usage.cacheWrite,
    },
    latency_s: latency,
    meta: { api_status: answer.status, expected, sql: answer.sql },
  };
  await appendFile(path.join(OUT_DIR, "results.jsonl"), JSON.stringify(row) + "\n");

  const trace = [
    { role: "user", content: c.question },
    ...(answer.sql ? [{ role: "tool_call", name: "run_sql", content: answer.sql }] : []),
    ...(answer.rows.length
      ? [{ role: "tool_result", content: JSON.stringify(answer.rows.slice(0, 10), null, 2) }]
      : []),
    { role: "assistant", content: answer.text },
  ];
  await writeFile(
    path.join(OUT_DIR, "traces", `${c.id}_rep0.json`),
    JSON.stringify(trace, null, 2)
  );
};

/** Pass rate with a rough 95% range, e.g. "14/15 = 93% (±13)". */
const rate = (list: Result[]) => {
  const p = list.filter(r => r.pass).length / list.length;
  const margin = 1.96 * Math.sqrt((p * (1 - p)) / list.length);
  return `${list.filter(r => r.pass).length}/${list.length} = ${Math.round(p * 100)}% (±${Math.round(margin * 100)})`;
};

const main = async () => {
  await mkdir(path.join(OUT_DIR, "traces"), { recursive: true });
  await writeFile(path.join(OUT_DIR, "results.jsonl"), ""); // start fresh
  await writeFile(path.join(OUT_DIR, "errors.jsonl"), "");
  await writeFile(
    path.join(FLOW_DIR, "_state.json"),
    JSON.stringify({ metrics: [{ id: "pass", label: "Pass", kind: "binary" }] }, null, 2)
  );
  console.log(`Running ${CASES.length} cases against ${API_URL} (variant "${VARIANT}")\n`);

  // A few workers take cases from the queue until it's empty.
  const results: Result[] = [];
  const queue = [...CASES];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) await runCase(c, results);
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const answerCases = results.filter(r => r.group === "answer");
  const refuseCases = results.filter(r => r.group === "refuse");
  // Average tokens per question. Cached prompt tokens are billed at 0.1x (read) or 1.25x (write).
  const avg = (pick: (u: Answer["usage"]) => number) =>
    results.reduce((sum, r) => sum + pick(r.answer.usage), 0) / results.length;
  const [tokensIn, tokensOut] = [avg(u => u.input), avg(u => u.output)];
  const [cacheRead, cacheWrite] = [avg(u => u.cacheRead), avg(u => u.cacheWrite)];
  const price = PRICES[results[0]?.answer.model] ?? { in: 0, out: 0 };
  const costPerQuestion =
    ((tokensIn + cacheRead * 0.1 + cacheWrite * 1.25) * price.in + tokensOut * price.out) / 1e6;
  const latency = results.reduce((sum, r) => sum + r.latency, 0) / results.length;

  console.log(`\nShould answer: ${rate(answerCases)}`);
  console.log(`Should refuse: ${rate(refuseCases)}`);
  console.log(`Overall:       ${rate(results)}`);
  console.log(
    `Per question:  ${Math.round(tokensIn)} in + ${Math.round(cacheRead)} cache-read + ` +
      `${Math.round(cacheWrite)} cache-write / ${Math.round(tokensOut)} out tokens, ` +
      `$${costPerQuestion.toFixed(5)}, ${latency.toFixed(1)} s   (model ${results[0]?.answer.model})`
  );
  console.log(`Not scored (API or service errors): ${CASES.length - results.length}`);
  console.log(`\nResults: ${OUT_DIR}`);
  await db.close();
};

main().catch(err => {
  console.error("❌ Eval failed:", err);
  process.exitCode = 1;
});
