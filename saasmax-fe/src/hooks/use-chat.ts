import { useEffect, useRef, useState } from "react";
import { askQuestion, type Chart, type Row } from "@/services/query.service";

/** One question and everything that came back for it. */
export type Answer = {
  id: number;
  question: string;
  loading: boolean;
  sql?: string;
  chart?: Chart;
  columns?: string[];
  rows?: Row[];
  rowsRead?: number;
  summary: string;
  blocked?: { reason: string; sql: string };
  cannotAnswer?: string;
  error?: string;
};

// The chat is saved in this browser, so it survives a reload. Capped to stay well inside the
// browser's storage limit (about 5 MB).
const STORAGE_KEY = "explorer-chat";
const MAX_SAVED_ANSWERS = 20;
const MAX_SAVED_ROWS = 200;

const loadSaved = (): Answer[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as Answer[];
    return saved.map(answer => ({ ...answer, loading: false }));
  } catch {
    return []; // storage blocked or the saved value is broken: start empty
  }
};

const save = (answers: Answer[]) => {
  try {
    const finished = answers
      .filter(answer => !answer.loading)
      .slice(-MAX_SAVED_ANSWERS)
      .map(answer => ({ ...answer, rows: answer.rows?.slice(0, MAX_SAVED_ROWS) }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(finished));
  } catch {
    // storage full or blocked: the chat still works, it just won't survive a reload
  }
};

/** The chat: a list of answers, and `ask()` to add one. Answers fill in as events stream in. */
export function useChat() {
  const [answers, setAnswers] = useState<Answer[]>(loadSaved);
  const controller = useRef<AbortController | null>(null);

  // Leaving the page cancels a question that is still streaming.
  useEffect(() => () => {
    controller.current?.abort();
  }, []);

  // Save once nothing is streaming (not on every word of a summary).
  const busy = answers.some(a => a.loading);
  useEffect(() => {
    if (!busy) save(answers);
  }, [answers, busy]);

  const clear = () => setAnswers([]);

  const ask = async (question: string) => {
    const id = Date.now();
    const update = (change: (answer: Answer) => Partial<Answer>) =>
      setAnswers(list => list.map(a => (a.id === id ? { ...a, ...change(a) } : a)));

    setAnswers(list => [...list, { id, question, loading: true, summary: "" }]);
    controller.current = new AbortController();

    try {
      await askQuestion(
        question,
        {
          onSql: ({ sql, chart }) => update(() => ({ sql, chart })),
          onRows: ({ columns, rows, rowsRead }) => update(() => ({ columns, rows, rowsRead })),
          onSummary: text => update(a => ({ summary: a.summary + text })),
          onBlocked: blocked => update(() => ({ blocked })),
          onCannotAnswer: reason => update(() => ({ cannotAnswer: reason })),
          onError: message => update(() => ({ error: message })),
        },
        controller.current.signal,
      );
    } catch (err) {
      if (!controller.current?.signal.aborted) {
        update(() => ({ error: err instanceof Error ? err.message : "Something went wrong." }));
      }
    } finally {
      update(() => ({ loading: false }));
    }
  };

  return { answers, ask, busy, clear };
}
