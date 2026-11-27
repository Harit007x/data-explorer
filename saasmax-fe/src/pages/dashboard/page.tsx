import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { CalendarIcon, ChevronDownIcon, ClockIcon, DollarCircleIcon, RouteIcon, TaxiIcon } from "@ds/icons";

import { Button } from "@ds/ui/button";
import { ButtonGroup } from "@ds/ui/button-group";
import { Calendar } from "@ds/ui/calendar";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@ds/ui/chart";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@ds/ui/dropdown-menu";
import { Metric, Page, PageSection, PageTitle, Panel, PanelRow, TileGrid } from "@ds/layout";
import { Popover, PopoverContent, PopoverTrigger } from "@ds/ui/popover";
import { SegmentedControl } from "@ds/ui/segmented-control";
import { StatTile } from "@ds/ui/stat-tile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ds/ui/table";
import NumberFlow from "@number-flow/react";
import { useStats } from "@/hooks/use-stats";
import { useDaily, useHourly, useTopZones } from "@/hooks/use-insights";

const STAT_ICONS = [
  <TaxiIcon key="trips" />,
  <DollarCircleIcon key="revenue" />,
  <RouteIcon key="distance" />,
  <ClockIcon key="latest" />,
];

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function DashboardPage() {
  const { data: stats, error } = useStats();
  const tiles = [
    {
      label: "Total Trips",
      value: stats ? <NumberFlow value={stats.trips} locales="en-US" /> : "—",
    },
    {
      label: "Revenue",
      value: stats ? (
        <NumberFlow
          value={stats.revenue}
          locales="en-US"
          format={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
        />
      ) : (
        "—"
      ),
    },
    {
      label: "Avg Distance",
      value: stats ? (
        <NumberFlow
          value={stats.avgDistance}
          suffix=" mi"
          format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
        />
      ) : (
        "—"
      ),
    },
    { label: "Latest Pickup", value: stats ? stats.latestPickup : "—" },
  ];
  return (
    <Page>
      <PageSection>
        <PageTitle title="Dashboard" actions={<RangePicker />} />
        {error && <p className="text-destructive">{error.message}</p>}
        <TileGrid>
          {tiles.map((stat, index) => (
            <StatTile key={stat.label} label={stat.label} value={stat.value} icon={STAT_ICONS[index]} />
          ))}
        </TileGrid>
      </PageSection>

      <PanelRow>
        <HourlyChart />
        <DailyChart />
      </PanelRow>

      <TopZones />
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

type HourMetric = "avgFare" | "avgDistance";

const hourlyConfig = {
  avgFare: { label: "Avg fare ($)", color: "var(--chart-1)" },
  avgDistance: { label: "Avg distance (mi)", color: "var(--chart-1)" },
} satisfies ChartConfig;

function HourlyChart() {
  const { data, error } = useHourly();
  const [metric, setMetric] = useState<HourMetric>("avgFare");
  const peak = data?.reduce((best, row) => (row[metric] > best[metric] ? row : best));

  return (
    <Panel
      title="By Hour of Day"
      actions={
        <SegmentedControl<HourMetric>
          aria-label="Metric"
          size="sm"
          value={metric}
          onChange={setMetric}
          options={[
            { value: "avgFare", label: "Fare" },
            { value: "avgDistance", label: "Distance" },
          ]}
        />
      }
    >
      {error && <p className="text-destructive">{error.message}</p>}
      <Metric label="Peak hour" value={peak ? `${peak.hour}:00` : "—"} />
      <ChartContainer config={hourlyConfig} className="aspect-auto h-72 w-full">
        <BarChart data={data ?? []} margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" />
          <XAxis dataKey="hour" tickLine={false} axisLine={false} tickMargin={10} />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent labelFormatter={(_, payload) => `${payload?.[0]?.payload.hour}:00`} />}
          />
          <Bar dataKey={metric} fill={`var(--color-${metric})`} radius={6} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}

const dailyConfig = {
  trips: { label: "Trips", color: "var(--chart-2)" },
} satisfies ChartConfig;

function DailyChart() {
  const { data, error } = useDaily();
  const busiest = data?.reduce((best, row) => (row.trips > best.trips ? row : best));

  return (
    <Panel title="Trips per Day">
      {error && <p className="text-destructive">{error.message}</p>}
      <Metric label="Busiest day" value={busiest ? busiest.day : "—"} />
      <ChartContainer config={dailyConfig} className="aspect-auto h-72 w-full">
        <BarChart data={data ?? []} margin={{ top: 8, left: 0, right: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tickMargin={10}
            tickFormatter={(day: string) => String(Number(day.slice(8)))}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                formatter={(value, _name, item) => {
                  const change = item.payload.pctChange as number | null;
                  return (
                    <span className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">Trips</span>
                      <span className="font-medium tabular-nums">
                        {Number(value).toLocaleString()}
                        {change !== null && ` (${change > 0 ? "+" : ""}${change}%)`}
                      </span>
                    </span>
                  );
                }}
              />
            }
          />
          <Bar dataKey="trips" fill="var(--color-trips)" radius={6} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </Panel>
  );
}

function TopZones() {
  const { data, error } = useTopZones();

  return (
    <Panel title="Top 10 Pickup Zones by Revenue">
      {error && <p className="text-destructive">{error.message}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>#</TableHead>
            <TableHead>Zone</TableHead>
            <TableHead>Borough</TableHead>
            <TableHead className="text-right">Trips</TableHead>
            <TableHead className="text-right">Revenue</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data?.map((row, index) => (
            <TableRow key={row.zone}>
              <TableCell className="tabular-nums">{index + 1}</TableCell>
              <TableCell className="font-medium">{row.zone}</TableCell>
              <TableCell>{row.borough}</TableCell>
              <TableCell className="text-right tabular-nums">{row.trips.toLocaleString()}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{money(row.revenue)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Panel>
  );
}
