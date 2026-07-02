import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

export const currency = (n: number | null | undefined, symbol = "₹") =>
  `${symbol}${(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export const compactCurrency = (n: number | null | undefined, symbol = "₹") => {
  const v = n ?? 0;
  if (v >= 10000000) return `${symbol}${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `${symbol}${(v / 100000).toFixed(2)}L`;
  if (v >= 1000) return `${symbol}${(v / 1000).toFixed(1)}K`;
  return `${symbol}${v}`;
};

export const fmtDate = (d?: string | Date | null) => (d ? dayjs(d).format("DD MMM YYYY") : "—");
export const fmtDateTime = (d?: string | Date | null) => (d ? dayjs(d).format("DD MMM YYYY, h:mm A") : "—");
export const fmtTime = (d?: string | Date | null) => (d ? dayjs(d).format("h:mm A") : "—");
export const fromNow = (d?: string | Date | null) => (d ? dayjs(d).fromNow() : "—");
export const toInputDate = (d?: string | Date | null) => (d ? dayjs(d).format("YYYY-MM-DD") : "");
export const toInputDateTime = (d?: string | Date | null) => (d ? dayjs(d).format("YYYY-MM-DDTHH:mm") : "");

export const initials = (name: string) =>
  name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export const titleCase = (s: string) =>
  s.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

export const isOverdue = (d?: string | Date | null) => (d ? dayjs(d).isBefore(dayjs(), "day") : false);
export const isToday = (d?: string | Date | null) => (d ? dayjs(d).isSame(dayjs(), "day") : false);

export { dayjs };
