export type PeriodPreset = "today" | "week" | "month" | "last7" | "custom";

export type PeriodFilter = {
  preset: PeriodPreset;
  customStart?: string;
  customEnd?: string;
};

export const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "today", label: "Hoje" },
  { value: "last7", label: "7 dias" },
  { value: "month", label: "Este mês" },
  { value: "custom", label: "Personalizado" },
];

function parseLocalDate(dateString: string, endOfDay = false) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
  if (endOfDay) date.setHours(23, 59, 59, 999);
  else date.setHours(0, 0, 0, 0);
  return date;
}

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function getPeriodBounds(filter: PeriodFilter, referenceDate = new Date()) {
  if (filter.preset === "custom") {
    if (!filter.customStart || !filter.customEnd) return { start: null, end: null };
    const start = parseLocalDate(filter.customStart);
    const end = parseLocalDate(filter.customEnd, true);
    if (start.getTime() > end.getTime()) {
      return { start: end.toISOString(), end: start.toISOString() };
    }
    return { start: start.toISOString(), end: end.toISOString() };
  }

  const end = new Date(referenceDate);
  const start = startOfDay(referenceDate);
  if (filter.preset === "week") {
    const weekday = start.getDay();
    start.setDate(start.getDate() - (weekday === 0 ? 6 : weekday - 1));
  } else if (filter.preset === "month") {
    start.setDate(1);
  } else if (filter.preset === "last7") {
    start.setDate(start.getDate() - 6);
  }

  return { start: start.toISOString(), end: end.toISOString() };
}

export function isInBounds(isoDate: string, bounds: { start: string | null; end: string | null }) {
  if (!bounds.start && !bounds.end) return true;
  const time = new Date(isoDate).getTime();
  if (bounds.start && time < new Date(bounds.start).getTime()) return false;
  if (bounds.end && time > new Date(bounds.end).getTime()) return false;
  return true;
}
