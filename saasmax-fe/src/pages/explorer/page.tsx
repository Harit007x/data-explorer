import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type YAxisTickContentProps,
} from "recharts";
import {
  BlockedIcon,
  CodeIcon,
  DeleteIcon,
  LoaderIcon,
  QuestionIcon,
  SendIcon,
  TableIcon,
  WarningIcon,
} from "@ds/icons";

import { Button } from "@ds/ui/button";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@ds/ui/chart";
import { Input } from "@ds/ui/input";
import { Page, PageTitle, Panel } from "@ds/layout";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ds/ui/table";
import { cn } from "@/lib/utils";
import { useChat, type Answer } from "@/hooks/use-chat";
import type { Chart, Row } from "@/services/query.service";

const EXAMPLES = [
  "Which 5 pickup zones made the most revenue?",
  "How does the average tip change by hour of day?",
  "How many trips were paid by card vs cash?",
  "Which day of the week has the most trips?",
];

const TABLE_ROWS = 20;

/** Chat with the data: ask a question, get a summary, a chart, the rows and the SQL. */
export default function ExplorerPage() {
  const { answers, ask, busy, clear } = useChat();
  const [question, setQuestion] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  // Keep the newest answer in view while it streams in. (Braces: newer Chrome returns a Promise
  // from scrollIntoView, and an effect may only return a clean-up function.)
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [answers]);

  const submit = (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setQuestion("");
    void ask(q);
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(question);
  };

  return (
    <Page width="narrow">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Ask the data"
          actions={
            answers.length > 0 && (
              <Button variant="outline" size="sm" onClick={clear} disabled={busy}>
                <DeleteIcon />
                Clear chat
              </Button>
            )
          }
        />

        {answers.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-callout text-muted-foreground">
              Ask about New York yellow taxi trips in January 2024. New trips keep streaming in, so
              answers use the latest data.
            </p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map(example => (
                <Button key={example} variant="outline" size="sm" onClick={() => submit(example)}>
                  {example}
                </Button>
              ))}
            </div>
          </div>
        )}

        {answers.map(answer => (
          <AnswerView key={answer.id} answer={answer} />
        ))}
        <div ref={bottom} />

        <form onSubmit={onSubmit} className="sticky bottom-0 flex gap-2 bg-background py-3">
          <Input
            aria-label="Question"
            placeholder="Ask a question about the trips…"
            value={question}
            maxLength={500}
            onChange={event => setQuestion(event.target.value)}
          />
          <Button type="submit" disabled={busy || !question.trim()}>
            {busy ? <LoaderIcon className="animate-spin" /> : <SendIcon />}
            Ask
          </Button>
        </form>
      </div>
    </Page>
  );
}

function AnswerView({ answer }: { answer: Answer }) {
  const hasRows = !!answer.rows && answer.rows.length > 0;
  const charted = hasRows && !!answer.chart && canChart(answer.chart, answer.rows!);
  const waiting = answer.loading && !answer.summary && !answer.blocked && !answer.error;

  return (
    <div className="flex flex-col gap-3">
      <p className="max-w-[85%] self-end rounded-lg bg-primary px-3 py-2 text-callout text-primary-foreground">
        {answer.question}
      </p>

      <Panel title={answer.chart?.title || "Answer"}>
        {waiting && (
          <Notice icon={<LoaderIcon className="animate-spin" />}>
            {answer.sql ? "Running the query…" : "Writing a query…"}
          </Notice>
        )}

        {answer.blocked && (
          <Notice tone="warning" icon={<BlockedIcon />} title="Blocked: this query isn't allowed">
            {answer.blocked.reason}
          </Notice>
        )}
        {answer.cannotAnswer && (
          <Notice icon={<QuestionIcon />} title="This can't be answered from the trip data">
            {answer.cannotAnswer}
          </Notice>
        )}
        {answer.error && (
          <Notice tone="error" icon={<WarningIcon />} title="Something went wrong">
            {answer.error}
          </Notice>
        )}

        {answer.summary && <p className="text-callout leading-relaxed">{answer.summary}</p>}

        {hasRows && charted && <ResultChart chart={answer.chart!} rows={answer.rows!} />}

        {/* With a chart, the rows are extra detail: folded away. Without one, they are the answer. */}
        {hasRows && (
          <Details
            icon={<TableIcon />}
            label={`Data · ${answer.rows!.length.toLocaleString("en-US")} rows`}
            open={!charted}
          >
            <ResultTable columns={answer.columns ?? []} rows={answer.rows!} />
          </Details>
        )}

        {(answer.sql || answer.blocked) && (
          <Details
            icon={<CodeIcon />}
            label={
              answer.rowsRead === undefined
                ? "Generated SQL"
                : `Generated SQL · read ${answer.rowsRead.toLocaleString("en-US")} rows`
            }
            open={!!answer.blocked}
          >
            <pre className="overflow-x-auto rounded-md bg-muted p-3 font-mono whitespace-pre-wrap">
              {answer.blocked?.sql ?? answer.sql}
            </pre>
          </Details>
        )}
      </Panel>
    </div>
  );
}

function Notice({
  tone = "muted",
  icon,
  title,
  children,
}: {
  tone?: "muted" | "warning" | "error";
  icon: ReactNode;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex gap-2 rounded-md border p-3 text-callout [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
        tone === "muted" && "border-border text-muted-foreground",
        tone === "warning" && "border-warning/40 bg-warning/10",
        tone === "error" && "border-destructive/40 bg-destructive/10",
      )}
    >
      {icon}
      <div>
        {title && <p className="font-medium text-foreground">{title}</p>}
        <p>{children}</p>
      </div>
    </div>
  );
}

/** A chart needs a bar/line suggestion, both columns in the result, and numbers in the y column. */
const canChart = (chart: Chart, rows: Row[]) =>
  chart.type !== "table" &&
  chart.x in rows[0] &&
  chart.y in rows[0] &&
  rows.every(row => !Number.isNaN(Number(row[chart.y])));

/** "total_revenue" → "Total revenue" */
const humanize = (column: string) =>
  column.replace(/_/g, " ").replace(/^\w/, letter => letter.toUpperCase());

/** Money columns get a $ sign; `short` gives 11.2M instead of 11,182,206.27. */
const formatNumber = (value: number, money: boolean, short: boolean) =>
  new Intl.NumberFormat("en-US", {
    notation: short ? "compact" : "standard",
    maximumFractionDigits: short ? 1 : 2,
    ...(money && { style: "currency", currency: "USD" }),
  }).format(value);

const MONEY_COLUMN = /revenue|fare|tip|amount|total|cost|price|usd/i;
const BAR_HEIGHT = 30;
const MAX_HORIZONTAL_BARS = 15;

/**
 * Comparing up to 15 categories (zones, payment types) → horizontal bars: every name readable on
 * the left, the value at the end of each bar, height growing with the number of bars.
 * Values over time, number labels (hours 0-23) or many bars → a compact vertical chart.
 */
function ResultChart({ chart, rows }: { chart: Chart; rows: Row[] }) {
  const data = rows.map(row => ({ label: String(row[chart.x]), value: Number(row[chart.y]) }));
  const money = MONEY_COLUMN.test(chart.y);
  const name = humanize(chart.y);
  const config = { value: { label: name, color: "var(--chart-1)" } } satisfies ChartConfig;

  const tooltip = (
    <ChartTooltip
      cursor={false}
      content={
        <ChartTooltipContent
          formatter={value => (
            <span className="flex w-full justify-between gap-4">
              <span className="text-muted-foreground">{name}</span>
              <span className="font-medium tabular-nums">
                {formatNumber(Number(value), money, false)}
              </span>
            </span>
          )}
        />
      }
    />
  );

  const longestLabel = Math.max(...data.map(point => point.label.length));
  const numberLabels = data.every(point => /^\d+$/.test(point.label)); // hours, day numbers
  const horizontal =
    chart.type === "bar" && data.length <= MAX_HORIZONTAL_BARS && !numberLabels;

  if (horizontal) {
    return (
      <ChartContainer
        config={config}
        className="aspect-auto w-full"
        style={{ height: data.length * BAR_HEIGHT + 8 }}
      >
        <BarChart data={data} layout="vertical" margin={{ top: 0, left: 0, right: 64, bottom: 0 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="label"
            tickLine={false}
            axisLine={false}
            width={Math.min(longestLabel * 8 + 12, 220)}
            // One line per label; recharts' own ticks wrap long names onto two lines.
            tick={({ x, y, payload }: YAxisTickContentProps) => (
              <text
                x={x}
                y={y}
                dy={4}
                textAnchor="end"
                className="fill-muted-foreground text-footnote"
              >
                {payload.value}
              </text>
            )}
          />
          {tooltip}
          <Bar dataKey="value" fill="var(--color-value)" radius={4} barSize={18} isAnimationActive={false}>
            <LabelList
              dataKey="value"
              position="right"
              className="fill-foreground text-footnote tabular-nums"
              formatter={(value: unknown) => formatNumber(Number(value), money, true)}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    );
  }

  const axes = (
    <>
      <CartesianGrid vertical={false} strokeDasharray="4 4" />
      <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
      <YAxis
        tickLine={false}
        axisLine={false}
        width={52}
        tickFormatter={(value: number) => formatNumber(value, money, true)}
      />
      {tooltip}
    </>
  );

  return (
    <ChartContainer config={config} className="aspect-auto h-48 w-full">
      {chart.type === "line" ? (
        <LineChart data={data} margin={{ top: 8, left: 0, right: 8, bottom: 0 }}>
          {axes}
          <Line
            dataKey="value"
            stroke="var(--color-value)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, left: 0, right: 8, bottom: 0 }}>
          {axes}
          <Bar dataKey="value" fill="var(--color-value)" radius={3} isAnimationActive={false} />
        </BarChart>
      )}
    </ChartContainer>
  );
}

const formatCell = (value: Row[string]) =>
  typeof value === "number" ? value.toLocaleString("en-US") : (value ?? "—");

function ResultTable({ columns, rows }: { columns: string[]; rows: Row[] }) {
  return (
    <div className="flex flex-col gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map(column => (
              <TableHead key={column}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(0, TABLE_ROWS).map((row, index) => (
            <TableRow key={index}>
              {columns.map(column => (
                <TableCell key={column} className="tabular-nums">
                  {formatCell(row[column])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {rows.length > TABLE_ROWS && (
        <p className="text-footnote text-muted-foreground">
          Showing {TABLE_ROWS} of {rows.length.toLocaleString("en-US")} rows.
        </p>
      )}
    </div>
  );
}

/** A section that opens on click: the data table, the SQL. */
function Details({
  icon,
  label,
  open,
  children,
}: {
  icon: ReactNode;
  label: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="text-footnote">
      <summary className="flex cursor-pointer items-center gap-1.5 text-muted-foreground select-none [&_svg]:size-3.5">
        {icon}
        {label}
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
