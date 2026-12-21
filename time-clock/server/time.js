export const TZ = "America/Chicago";

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function zonedParts(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map = {};
  for (const part of fmt.formatToParts(value)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    weekday: map.weekday,
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

export function ymd(parts) {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function todayYmd(date = new Date()) {
  return ymd(zonedParts(date));
}

export function pad(n) {
  return String(n).padStart(2, "0");
}

export function chicagoLocalToUtc(year, month, day, hour = 0, minute = 0, second = 0) {
  let utc = Date.UTC(year, month - 1, day, hour, minute, second);
  for (let i = 0; i < 4; i += 1) {
    const parts = zonedParts(new Date(utc));
    const asIf = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
    const delta = wanted - asIf;
    if (delta === 0) break;
    utc += delta;
  }
  return new Date(utc);
}

export function parseYmd(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

export function startOfDay(ymdStr) {
  const parts = parseYmd(ymdStr);
  if (!parts) throw new Error("Invalid date");
  return chicagoLocalToUtc(parts.year, parts.month, parts.day, 0, 0, 0);
}

export function addDaysYmd(ymdStr, days) {
  const parts = parseYmd(ymdStr);
  const noon = chicagoLocalToUtc(parts.year, parts.month, parts.day, 12, 0, 0);
  return ymd(zonedParts(new Date(noon.getTime() + days * 86400000)));
}

export function weekStartYmd(date = new Date()) {
  const parts = zonedParts(date);
  const daysFromMonday = (WEEKDAYS[parts.weekday] + 6) % 7;
  return addDaysYmd(ymd(parts), -daysFromMonday);
}

export function weekDays(weekStart) {
  return Array.from({ length: 7 }, (_, i) => addDaysYmd(weekStart, i));
}

export function formatClock(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(date instanceof Date ? date : new Date(date));
}

export function formatTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  }).format(date instanceof Date ? date : new Date(date));
}

export function formatDay(ymdStr) {
  const start = startOfDay(ymdStr);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(start);
}

export function formatDateTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date instanceof Date ? date : new Date(date));
}

export function toDatetimeLocalValue(date) {
  const parts = zonedParts(date);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function fromDatetimeLocalValue(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  return chicagoLocalToUtc(
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
}

export function daysBetween(startYmd, endYmd) {
  const start = startOfDay(startYmd).getTime();
  const end = startOfDay(endYmd).getTime();
  return Math.round((end - start) / 86400000);
}

export function payPeriodContaining(date, mode, anchorYmd) {
  const day = todayYmd(date);
  if (mode === "weekly") {
    const start = weekStartYmd(date);
    return { start, end: addDaysYmd(start, 6) };
  }
  const anchor = parseYmd(anchorYmd) ? anchorYmd : weekStartYmd(date);
  const delta = daysBetween(anchor, day);
  const offset = ((delta % 14) + 14) % 14;
  const start = addDaysYmd(day, -offset);
  return { start, end: addDaysYmd(start, 13) };
}

export function hoursBetween(start, end) {
  return Math.max(0, (new Date(end).getTime() - new Date(start).getTime()) / 3600000);
}

export function roundHours(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
