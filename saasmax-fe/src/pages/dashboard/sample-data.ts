/**
 * Placeholder numbers for the example dashboard. Replace with API calls
 * (TanStack Query + `lib/api.ts`) when the backend has real data.
 */

export type Period = "weekly" | "monthly" | "yearly";

export const STATS = [
  { label: "Total Revenue", value: "$35,098", change: "+0.24%", tone: "indigo" },
  { label: "Total Orders", value: "9,654", change: "+2.98%", tone: "pink" },
  { label: "New Customers", value: "6,013", change: "+1.65%", tone: "orange" },
  { label: "Conversion Rate", value: "7.8%", change: "+1.8%", tone: "sky" },
] as const;

/** Sales trend, stacked: new users on the bottom, existing users on top. */
export const SALES: Record<Period, { label: string; newUsers: number; existing: number }[]> = {
  weekly: [
    { label: "Mon", newUsers: 1200, existing: 900 },
    { label: "Tue", newUsers: 1650, existing: 1100 },
    { label: "Wed", newUsers: 1400, existing: 1300 },
    { label: "Thu", newUsers: 2100, existing: 800 },
    { label: "Fri", newUsers: 1900, existing: 1500 },
    { label: "Sat", newUsers: 1000, existing: 700 },
    { label: "Sun", newUsers: 850, existing: 600 },
  ],
  monthly: [
    { label: "Jan", newUsers: 1800, existing: 1400 },
    { label: "Feb", newUsers: 3400, existing: 1900 },
    { label: "Mar", newUsers: 2500, existing: 1950 },
    { label: "Apr", newUsers: 4200, existing: 1250 },
    { label: "May", newUsers: 3900, existing: 2400 },
    { label: "Jun", newUsers: 3000, existing: 2300 },
    { label: "Jul", newUsers: 3600, existing: 1150 },
  ],
  yearly: [
    { label: "2020", newUsers: 21000, existing: 9000 },
    { label: "2021", newUsers: 26000, existing: 14000 },
    { label: "2022", newUsers: 31000, existing: 17000 },
    { label: "2023", newUsers: 29000, existing: 22000 },
    { label: "2024", newUsers: 38000, existing: 24000 },
    { label: "2025", newUsers: 42000, existing: 29000 },
    { label: "2026", newUsers: 47000, existing: 31000 },
  ],
};

/** Revenue breakdown: online above the axis, offline below, three readings a day. */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ONLINE = [62, 48, 80, 95, 42, 100, 55, 70, 78, 30, 64, 48, 60, 82, 52, 90, 46, 63, 74, 58, 66];
const OFFLINE = [30, 54, 22, 40, 66, 38, 50, 32, 46, 52, 34, 44, 60, 72, 26, 74, 36, 48, 40, 56, 30];
export const BREAKDOWN = ONLINE.map((online, index) => ({
  day: DAYS[Math.floor(index / 3)],
  slot: index,
  online,
  offline: -OFFLINE[index],
}));

export type TransactionStatus = "pending" | "success" | "failed";

export const TRANSACTIONS: {
  id: string;
  customer: string;
  product: string;
  status: TransactionStatus;
  qty: number;
  unitPrice: number;
}[] = [
  { id: "05821", customer: "Daniel Hartono", product: "Premium Office Desk", status: "pending", qty: 10, unitPrice: 3200 },
  { id: "05822", customer: "Sinta Maharani", product: "Ergonomic Chair", status: "success", qty: 15, unitPrice: 2750 },
  { id: "05823", customer: "Marcus Lee", product: "Standing Desk Frame", status: "success", qty: 4, unitPrice: 1890 },
  { id: "05824", customer: "Ava Thompson", product: "Monitor Arm", status: "failed", qty: 20, unitPrice: 240 },
  { id: "05825", customer: "Rafael Gómez", product: "Acoustic Panel Set", status: "pending", qty: 8, unitPrice: 560 },
  { id: "05826", customer: "Priya Nair", product: "Desk Lamp Pro", status: "success", qty: 30, unitPrice: 120 },
];
