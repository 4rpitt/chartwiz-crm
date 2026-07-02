import dayjs from "dayjs";

export const startOfToday = () => dayjs().startOf("day").toDate();
export const endOfToday = () => dayjs().endOf("day").toDate();
export const startOfWeek = () => dayjs().startOf("week").toDate();
export const startOfMonth = () => dayjs().startOf("month").toDate();
export const endOfMonth = () => dayjs().endOf("month").toDate();
export const daysFromNow = (n: number) => dayjs().add(n, "day").toDate();
export const startOfDayAgo = (n: number) => dayjs().subtract(n, "day").startOf("day").toDate();

/** Returns an array of {date,label} day buckets for the last n days (inclusive of today). */
export function lastNDays(n: number): Array<{ key: string; label: string; start: Date; end: Date }> {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = dayjs().subtract(i, "day");
    out.push({
      key: d.format("YYYY-MM-DD"),
      label: d.format("DD MMM"),
      start: d.startOf("day").toDate(),
      end: d.endOf("day").toDate(),
    });
  }
  return out;
}

/** Returns an array of month buckets for the last n months (inclusive of current). */
export function lastNMonths(n: number): Array<{ key: string; label: string; start: Date; end: Date }> {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = dayjs().subtract(i, "month");
    out.push({
      key: d.format("YYYY-MM"),
      label: d.format("MMM YY"),
      start: d.startOf("month").toDate(),
      end: d.endOf("month").toDate(),
    });
  }
  return out;
}

export { dayjs };
