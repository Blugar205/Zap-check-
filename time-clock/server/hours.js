import {
  addDaysYmd,
  hoursBetween,
  roundHours,
  startOfDay,
  todayYmd,
  weekDays,
  weekStartYmd,
  ymd,
  zonedParts,
} from "./time.js";

export const DEPARTMENTS = [
  "Steel City Tap Co.",
  "Classic Printing & Signs",
  "Presto Embroidery",
];

export const OT_APPROACHING = 35;
export const OT_THRESHOLD = 40;
export const LONG_SHIFT_HOURS = 10;
export const LONG_BREAK_HOURS = 2;

export function sortPunches(punches) {
  return [...punches]
    .filter((p) => !p.voided)
    .sort((a, b) => {
      const diff = new Date(a.punched_at).getTime() - new Date(b.punched_at).getTime();
      return diff !== 0 ? diff : Number(a.id) - Number(b.id);
    });
}

export function deriveState(punches, now = new Date()) {
  const ordered = sortPunches(punches);
  let status = "out";
  let shiftStart = null;
  let department = null;
  let breakStart = null;
  let lastPunch = null;

  for (const punch of ordered) {
    lastPunch = punch;
    if (punch.punch_type === "clock_in" && status === "out") {
      status = "in";
      shiftStart = punch.punched_at;
      department = punch.department || department;
      breakStart = null;
    } else if (punch.punch_type === "break_start" && status === "in") {
      status = "break";
      breakStart = punch.punched_at;
    } else if (punch.punch_type === "break_end" && status === "break") {
      status = "in";
      breakStart = null;
    } else if (punch.punch_type === "clock_out" && (status === "in" || status === "break")) {
      status = "out";
      shiftStart = null;
      breakStart = null;
    }
  }

  const open = status === "in" || status === "break";
  return {
    status,
    statusLabel: status === "in" ? "Clocked In" : status === "break" ? "On Break" : "Clocked Out",
    shiftStart,
    breakStart,
    department,
    lastPunch,
    open,
    shiftHours: open && shiftStart ? hoursBetween(shiftStart, now) : 0,
  };
}

export function workedIntervals(punches, now = new Date()) {
  const ordered = sortPunches(punches);
  const intervals = [];
  let status = "out";
  let openStart = null;
  let department = null;

  for (const punch of ordered) {
    const at = new Date(punch.punched_at);
    if (punch.punch_type === "clock_in" && status === "out") {
      status = "in";
      openStart = at;
      department = punch.department || null;
    } else if (punch.punch_type === "break_start" && status === "in" && openStart) {
      intervals.push({ start: openStart, end: at, department, open: false });
      status = "break";
      openStart = null;
    } else if (punch.punch_type === "break_end" && status === "break") {
      status = "in";
      openStart = at;
    } else if (punch.punch_type === "clock_out" && (status === "in" || status === "break")) {
      if (status === "in" && openStart) {
        intervals.push({ start: openStart, end: at, department, open: false });
      }
      status = "out";
      openStart = null;
    }
  }

  if (status === "in" && openStart) {
    intervals.push({ start: openStart, end: new Date(now), department, open: true });
  }
  return intervals;
}

export function splitIntervalByDay(interval) {
  const pieces = [];
  let cursor = new Date(interval.start);
  const end = new Date(interval.end);
  while (cursor < end) {
    const day = todayYmd(cursor);
    const nextMidnight = startOfDay(addDaysYmd(day, 1));
    const pieceEnd = nextMidnight < end ? nextMidnight : end;
    if (pieceEnd > cursor) {
      pieces.push({
        start: new Date(cursor),
        end: new Date(pieceEnd),
        day,
        department: interval.department,
        open: Boolean(interval.open && pieceEnd.getTime() === end.getTime()),
      });
    }
    cursor = pieceEnd;
  }
  return pieces;
}

export function clipInterval(interval, rangeStart, rangeEnd) {
  const start = new Date(Math.max(new Date(interval.start).getTime(), new Date(rangeStart).getTime()));
  const end = new Date(Math.min(new Date(interval.end).getTime(), new Date(rangeEnd).getTime()));
  if (end <= start) return null;
  return { ...interval, start, end };
}

export function hoursOnDay(punches, day, now = new Date()) {
  const start = startOfDay(day);
  const end = startOfDay(addDaysYmd(day, 1));
  let total = 0;
  for (const interval of workedIntervals(punches, now)) {
    const clipped = clipInterval(interval, start, end);
    if (clipped) total += hoursBetween(clipped.start, clipped.end);
  }
  return total;
}

export function weekSummary(punches, weekStart, now = new Date()) {
  const days = weekDays(weekStart);
  const weekStartAt = startOfDay(weekStart);
  const weekEndAt = startOfDay(addDaysYmd(weekStart, 7));
  const pieces = [];
  for (const interval of workedIntervals(punches, now)) {
    const clipped = clipInterval(interval, weekStartAt, weekEndAt);
    if (!clipped) continue;
    pieces.push(...splitIntervalByDay(clipped));
  }
  pieces.sort((a, b) => a.start - b.start);

  let running = 0;
  const daily = Object.fromEntries(days.map((day) => [day, { day, hours: 0, regular: 0, overtime: 0 }]));
  for (const piece of pieces) {
    const hours = hoursBetween(piece.start, piece.end);
    const before = running;
    running += hours;
    const regular = Math.max(0, Math.min(running, OT_THRESHOLD) - Math.min(before, OT_THRESHOLD));
    const overtime = Math.max(0, running - Math.max(before, OT_THRESHOLD));
    const bucket = daily[piece.day];
    if (bucket) {
      bucket.hours += hours;
      bucket.regular += regular;
      bucket.overtime += overtime;
    }
  }

  const dayRows = days.map((day) => ({
    day,
    hours: roundHours(daily[day].hours),
    regular: roundHours(daily[day].regular),
    overtime: roundHours(daily[day].overtime),
  }));
  const total = dayRows.reduce((sum, row) => sum + row.hours, 0);
  const overtime = Math.max(0, total - OT_THRESHOLD);
  const regular = Math.min(total, OT_THRESHOLD);
  let flag = "ok";
  if (total >= OT_THRESHOLD) flag = "overtime";
  else if (total >= OT_APPROACHING) flag = "approaching";

  return {
    weekStart,
    weekEnd: addDaysYmd(weekStart, 6),
    days: dayRows,
    total: roundHours(total),
    regular: roundHours(regular),
    overtime: roundHours(overtime),
    flag,
  };
}

export function periodSummary(punches, periodStart, periodEnd, now = new Date()) {
  const rangeStart = startOfDay(periodStart);
  const rangeEnd = startOfDay(addDaysYmd(periodEnd, 1));
  let regular = 0;
  let overtime = 0;
  let total = 0;

  let cursor = weekStartYmd(rangeStart);
  const lastWeek = weekStartYmd(new Date(rangeEnd.getTime() - 1));
  while (cursor <= lastWeek) {
    const summary = weekSummary(punches, cursor, now);
    const weekStartAt = startOfDay(cursor);
    const weekEndAt = startOfDay(addDaysYmd(cursor, 7));
    const clipStart = new Date(Math.max(weekStartAt.getTime(), rangeStart.getTime()));
    const clipEnd = new Date(Math.min(weekEndAt.getTime(), rangeEnd.getTime()));
    if (clipEnd > clipStart) {
      const allocated = allocateRange(punches, cursor, clipStart, clipEnd, now);
      regular += allocated.regular;
      overtime += allocated.overtime;
      total += allocated.total;
    }
    cursor = addDaysYmd(cursor, 7);
    void summary;
  }

  return {
    regular: roundHours(regular),
    overtime: roundHours(overtime),
    total: roundHours(total),
  };
}

function allocateRange(punches, weekStart, clipStart, clipEnd, now) {
  const weekStartAt = startOfDay(weekStart);
  const weekEndAt = startOfDay(addDaysYmd(weekStart, 7));
  const pieces = [];
  for (const interval of workedIntervals(punches, now)) {
    const clipped = clipInterval(interval, weekStartAt, weekEndAt);
    if (clipped) pieces.push(clipped);
  }
  pieces.sort((a, b) => a.start - b.start);

  let running = 0;
  let regular = 0;
  let overtime = 0;
  let total = 0;
  for (const piece of pieces) {
    const hours = hoursBetween(piece.start, piece.end);
    const before = running;
    running += hours;
    const overlapStart = new Date(Math.max(piece.start.getTime(), clipStart.getTime()));
    const overlapEnd = new Date(Math.min(piece.end.getTime(), clipEnd.getTime()));
    if (overlapEnd <= overlapStart) continue;
    const overlapHours = hoursBetween(overlapStart, overlapEnd);
    total += overlapHours;
    const pieceRegularEnd = Math.min(running, OT_THRESHOLD);
    const overlapOffsetStart = hoursBetween(piece.start, overlapStart);
    const overlapOffsetEnd = overlapOffsetStart + overlapHours;
    const regularStart = Math.max(overlapOffsetStart, 0);
    const regularEnd = Math.min(overlapOffsetEnd, Math.max(0, OT_THRESHOLD - before));
    const regularPart = Math.max(0, regularEnd - regularStart);
    regular += regularPart;
    overtime += Math.max(0, overlapHours - regularPart);
    void pieceRegularEnd;
  }
  return { regular, overtime, total };
}

export function findExceptions(employee, punches, now = new Date()) {
  const state = deriveState(punches, now);
  const alerts = [];
  const today = todayYmd(now);

  if (state.open && state.shiftStart) {
    const shiftDay = todayYmd(state.shiftStart);
    const elapsed = hoursBetween(state.shiftStart, now);
    if (shiftDay < today) {
      alerts.push({
        code: "missed_clock_out",
        severity: "high",
        message: `${employee.name} is still clocked in from ${shiftDay}. The shift was never closed.`,
      });
    }
    if (elapsed >= LONG_SHIFT_HOURS) {
      alerts.push({
        code: "long_open_shift",
        severity: "high",
        message: `${employee.name} has an open shift of ${roundHours(elapsed)} hours.`,
      });
    }
    if (state.status === "break" && state.breakStart && hoursBetween(state.breakStart, now) >= LONG_BREAK_HOURS) {
      alerts.push({
        code: "long_break",
        severity: "medium",
        message: `${employee.name} has been on break for ${roundHours(hoursBetween(state.breakStart, now))} hours.`,
      });
    }
  }

  const ordered = sortPunches(punches);
  let shiftStart = null;
  for (const punch of ordered) {
    if (punch.punch_type === "clock_in") shiftStart = punch.punched_at;
    if (punch.punch_type === "clock_out" && shiftStart) {
      const elapsed = hoursBetween(shiftStart, punch.punched_at);
      if (elapsed >= LONG_SHIFT_HOURS) {
        alerts.push({
          code: "long_closed_shift",
          severity: "medium",
          message: `${employee.name} has a closed shift of ${roundHours(elapsed)} hours ending ${todayYmd(punch.punched_at)}.`,
        });
      }
      shiftStart = null;
    }
  }

  return alerts;
}

export function sequenceError(punches) {
  const ordered = sortPunches(punches);
  let status = "out";
  for (const punch of ordered) {
    if (punch.punch_type === "clock_in") {
      if (status !== "out") return "Clock-in must follow a clock-out.";
      status = "in";
    } else if (punch.punch_type === "break_start") {
      if (status !== "in") return "A break can start only while clocked in.";
      status = "break";
    } else if (punch.punch_type === "break_end") {
      if (status !== "break") return "A break can end only while on break.";
      status = "in";
    } else if (punch.punch_type === "clock_out") {
      if (status !== "in" && status !== "break") return "Clock-out must follow a clock-in.";
      status = "out";
    } else {
      return "Unknown punch type.";
    }
  }
  return null;
}

export function allowedActions(status) {
  if (status === "out") return ["clock_in"];
  if (status === "in") return ["break_start", "clock_out"];
  if (status === "break") return ["break_end", "clock_out"];
  return [];
}

export function chicagoWeekdayLabel(date) {
  return zonedParts(date).weekday;
}

export function dayKey(date) {
  return ymd(zonedParts(date));
}
