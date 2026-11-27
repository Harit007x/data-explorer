import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { CalendarIcon, CheckCircleFillIcon, ChevronDownIcon, ClockIcon, CloseCircleFillIcon, DollarCircleIcon, LoaderIcon, RouteIcon, SearchIcon, TaxiIcon } from "@ds/icons";

import { Badge } from "@ds/ui/badge";
import { Button } from "@ds/ui/button";
import { ButtonGroup } from "@ds/ui/button-group";
import { Calendar } from "@ds/ui/calendar";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@ds/ui/chart";
import { Checkbox } from "@ds/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@ds/ui/dropdown-menu";
import { Input } from "@ds/ui/input";
import { Metric, Page, PageSection, PageTitle, Panel, PanelRow, TileGrid } from "@ds/layout";
import { Popover, PopoverContent, PopoverTrigger } from "@ds/ui/popover";
import { SegmentedControl } from "@ds/ui/segmented-control";
import { StatTile } from "@ds/ui/stat-tile";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ds/ui/table";
import {
  BREAKDOWN,
  SALES,
  // STATS,
  TRANSACTIONS,
  type Period,
  type TransactionStatus,
} from "./sample-data";
import { useStats } from "@/hooks/use-stats";

const STAT_ICONS = [
  <TaxiIcon key="trips" />,
  <DollarCircleIcon key="revenue" />,
  <RouteIcon key="distance" />,
  <ClockIcon key="latest" />,
];

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });


/**
 * An example dashboard that shows the design system at work: KPI tiles,
 * two charts and a table. Its numbers come from `sample-data.ts`.
 */
export default function DashboardPage() {
  const { data: stats, error } = useStats();
  const tiles = [
    { label: "Total Trips", value: stats ? stats.trips.toLocaleString() : "—" },
    { label: "Revenue", value: stats ? money(stats.revenue) : "—" },
    { label: "Avg Distance", value: stats ? `${stats.avgDistance} mi` : "—" },
    { label: "Latest Pickup", value: stats ? stats.latestPickup : "—" },
  ];
  return (
    <Page>
      <PageSection>
        <PageTitle
          title="Dashboard"
          actions={<RangePicker />}
        />
        <p>{error?.message}</p>
        <TileGrid>
          {tiles.map((stat, index) => (
            <StatTile
              key={stat.label}
              label={stat.label}
              value={stat.value}
              // tone={stat.tone}
              icon={STAT_ICONS[index]}
            // change={stat.change}
            />
          ))}
        </TileGrid>
      </PageSection>

      <PanelRow>
        <SalesTrend />
        <RevenueBreakdown />
      </PanelRow>

      <RecentTransactions />
    </Page>
  );
}

/** "Daily ▾ | 📅 3 December": the period and the day the numbers are for. */
function RangePicker() {
  const [grain, setGrain] = useState("daily");
  const [date, setDate] = useState<Date>(() => new Date());
  return (
    <ButtonGroup>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="capitalize">
            {grain}
            <ChevronDownIcon className="text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup value={grain} onValueChange={setGrain}>
            <DropdownMenuRadioItem value="daily">Daily</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="weekly">Weekly</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="monthly">Monthly</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">
            <CalendarIcon className="text-muted-foreground" />
            {date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <Calendar mode="single" selected={date} onSelect={(next) => next && setDate(next)} />
        </PopoverContent>
      </Popover>
    </ButtonGroup>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-4 text-subhead">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[0.1875rem]" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

const salesConfig = {
  newUsers: { label: "New User", color: "var(--chart-1)" },
  existing: { label: "Existing User", color: "var(--chart-2)" },
} satisfies ChartConfig;

function SalesTrend() {
  const [period, setPeriod] = useState<Period>("monthly");
  const data = SALES[period];
  const total = data.reduce((sum, row) => sum + row.newUsers + row.existing, 0);

  return (
    <Panel
      title="Sales Trend"
      actions={
        <SegmentedControl<Period>
          aria-label="Period"
          size="sm"
          value={period}
          onChange={setPeriod}
          options={[
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
            { value: "yearly", label: "Yearly" },
          ]}
        />
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Metric label="Total Revenue" value={money(total)} />
        <Legend
          items={[
            { label: "New User", color: "var(--chart-1)" },
            { label: "Existing User", color: "var(--chart-2)" },
          ]}
        />
      </div>
      <ChartContainer config={salesConfig} className="aspect-auto h-72 w-full">
        <BarChart data={data} barCategoryGap="28%" margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
          <defs>
            <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="var(--color-newUsers)" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="white" strokeOpacity="0.16" strokeWidth="3" />
            </pattern>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="4 4" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
          {/* The background-coloured stroke opens a small gap between the stacked segments. */}
          <Bar dataKey="newUsers" stackId="a" fill="url(#hatch)" isAnimationActive={false} radius={10} stroke="var(--panel-surface)" strokeWidth={3} />
          <Bar dataKey="existing" stackId="a" fill="var(--color-existing)" isAnimationActive={false} radius={10} stroke="var(--panel-surface)" strokeWidth={3} />
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}

const breakdownConfig = {
  online: { label: "Online", color: "var(--chart-3)" },
  offline: { label: "Offline", color: "var(--chart-4)" },
} satisfies ChartConfig;

function RevenueBreakdown() {
  const total = BREAKDOWN.reduce((sum, row) => sum + row.online - row.offline, 0) * 60;
  return (
    <Panel title="Revenue Breakdown">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Metric label="Total Revenue" value={money(total)} />
        <Legend
          items={[
            { label: "Online", color: "var(--chart-3)" },
            { label: "Offline", color: "var(--chart-4)" },
          ]}
        />
      </div>
      <ChartContainer config={breakdownConfig} className="aspect-auto h-72 w-full">
        <BarChart data={BREAKDOWN} stackOffset="sign" barCategoryGap="22%" margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" />
          <XAxis
            dataKey="slot"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            interval={0}
            tickFormatter={(slot: number) => (slot % 3 === 1 ? BREAKDOWN[slot].day : "")}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => payload?.[0]?.payload.day}
                formatter={(value, name) => (
                  <span className="flex w-full justify-between gap-4">
                    <span className="text-muted-foreground">
                      {breakdownConfig[name as keyof typeof breakdownConfig].label}
                    </span>
                    <span className="font-medium tabular-nums">{Math.abs(Number(value))}</span>
                  </span>
                )}
              />
            }
          />
          <Bar dataKey="online" stackId="a" fill="var(--color-online)" isAnimationActive={false} radius={8} stroke="var(--panel-surface)" strokeWidth={2} />
          <Bar dataKey="offline" stackId="a" fill="var(--color-offline)" isAnimationActive={false} radius={8} stroke="var(--panel-surface)" strokeWidth={2} />
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}

const STATUS: Record<
  TransactionStatus,
  { label: string; variant: "warning" | "success" | "danger"; icon: React.ReactNode }
> = {
  pending: { label: "Pending", variant: "warning", icon: <LoaderIcon /> },
  success: { label: "Success", variant: "success", icon: <CheckCircleFillIcon /> },
  failed: { label: "Failed", variant: "danger", icon: <CloseCircleFillIcon /> },
};

function RecentTransactions() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return TRANSACTIONS;
    return TRANSACTIONS.filter((row) =>
      [row.id, row.customer, row.product, row.status].some((field) =>
        field.toLowerCase().includes(needle),
      ),
    );
  }, [query]);
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.id));
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Panel
      title="Recent Transactions"
      actions={
        <div className="relative w-full sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          {/* sm:pl-9 too: a kit may set its own padding per breakpoint (Skita's sm:px-2.5), which would win over plain pl-9. */}
          <Input
            aria-label="Search transactions"
            className="pl-9 sm:pl-9"
            placeholder="Search..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <Checkbox
                aria-label="Select all"
                checked={allSelected}
                onCheckedChange={(checked) =>
                  setSelected(checked ? new Set(rows.map((row) => row.id)) : new Set())
                }
              />
            </TableHead>
            <TableHead>ID</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Product</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Unit Price</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const status = STATUS[row.status];
            return (
              <TableRow key={row.id} data-state={selected.has(row.id) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox
                    aria-label={`Select #${row.id}`}
                    checked={selected.has(row.id)}
                    onCheckedChange={() => toggle(row.id)}
                  />
                </TableCell>
                <TableCell className="font-medium underline underline-offset-4">#{row.id}</TableCell>
                <TableCell>{row.customer}</TableCell>
                <TableCell>{row.product}</TableCell>
                <TableCell>
                  <Badge variant={status.variant} className="text-footnote">
                    {status.icon}
                    {status.label}
                  </Badge>
                </TableCell>
                <TableCell className="text-right tabular-nums">{row.qty}</TableCell>
                <TableCell className="text-right tabular-nums">{money(row.unitPrice)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {money(row.qty * row.unitPrice)}
                </TableCell>
              </TableRow>
            );
          })}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="text-center text-muted-foreground">
                No transactions match “{query}”.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Panel>
  );
}
