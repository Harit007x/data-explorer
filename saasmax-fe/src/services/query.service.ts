import { streamPost } from "@/lib/api";

export type Chart = { type: "bar" | "line" | "table"; x: string; y: string; title: string };
export type Row = Record<string, string | number | null>;

/** What to do with each event the API streams back for one question. */
export type QueryHandlers = {
  onSql: (data: { sql: string; chart: Chart }) => void;
  onRows: (data: { columns: string[]; rows: Row[]; rowsRead?: number }) => void;
  onSummary: (text: string) => void;
  onBlocked: (data: { reason: string; sql: string }) => void;
  onCannotAnswer: (reason: string) => void;
  onError: (message: string) => void;
};

/** POST /api/query: sends the question and calls a handler for each event as it arrives. */
export const askQuestion = (question: string, handlers: QueryHandlers, signal?: AbortSignal) =>
  streamPost(
    "/query",
    { question },
    (event, data) => {
      // The API decides each event's shape (saasmax-be/src/controllers/query.controller.ts).
      const d = data as never;
      const text = (key: string) => (data as Record<string, string>)[key];
      if (event === "sql") handlers.onSql(d);
      else if (event === "rows") handlers.onRows(d);
      else if (event === "summary") handlers.onSummary(text("text"));
      else if (event === "blocked") handlers.onBlocked(d);
      else if (event === "cannot_answer") handlers.onCannotAnswer(text("reason"));
      else if (event === "error") handlers.onError(text("message"));
    },
    signal,
  );
