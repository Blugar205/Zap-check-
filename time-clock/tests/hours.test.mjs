import test from "node:test";
import assert from "node:assert/strict";
import {
  deriveState,
  findExceptions,
  periodSummary,
  sequenceError,
  weekSummary,
  workedIntervals,
} from "../server/hours.js";
import {
  chicagoLocalToUtc,
  payPeriodContaining,
  todayYmd,
  weekStartYmd,
} from "../server/time.js";

function punch(id, type, local, department = "Steel City Tap Co.") {
  const [day, time] = local.split(" ");
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return {
    id,
    punch_type: type,
    punched_at: chicagoLocalToUtc(year, month, date, hour, minute).toISOString(),
    department: type === "clock_in" ? department : null,
    voided: false,
  };
}

test("Chicago week starts on Monday", () => {
  const sunday = chicagoLocalToUtc(2026, 12, 20, 21, 0);
  assert.equal(todayYmd(sunday), "2026-12-20");
  assert.equal(weekStartYmd(sunday), "2026-12-14");
});

test("unpaid lunch is excluded from worked hours", () => {
  const punches = [
    punch(1, "clock_in", "2026-12-14 07:00"),
    punch(2, "break_start", "2026-12-14 12:00"),
    punch(3, "break_end", "2026-12-14 12:30"),
    punch(4, "clock_out", "2026-12-14 15:30"),
  ];
  const intervals = workedIntervals(punches, chicagoLocalToUtc(2026, 12, 14, 18, 0));
  const hours = intervals.reduce((sum, item) => sum + (item.end - item.start) / 3600000, 0);
  assert.equal(hours, 8);
  assert.equal(deriveState(punches).status, "out");
});

test("weekly overtime starts after 40 hours and flags 35", () => {
  const punches = [];
  let id = 1;
  for (const day of ["14", "15", "16", "17", "18"]) {
    punches.push(punch(id++, "clock_in", `2026-12-${day} 07:00`));
    punches.push(punch(id++, "clock_out", `2026-12-${day} 15:30`));
  }
  const now = chicagoLocalToUtc(2026, 12, 18, 18, 0);
  const summary = weekSummary(punches, "2026-12-14", now);
  assert.equal(summary.total, 42.5);
  assert.equal(summary.regular, 40);
  assert.equal(summary.overtime, 2.5);
  assert.equal(summary.flag, "overtime");
  assert.equal(summary.days[4].overtime, 2.5);
});

test("approaching overtime is flagged at 35 hours", () => {
  const punches = [];
  let id = 1;
  for (const day of ["14", "15", "16", "17", "18"]) {
    punches.push(punch(id++, "clock_in", `2026-12-${day} 08:00`));
    punches.push(punch(id++, "clock_out", `2026-12-${day} 15:00`));
  }
  const summary = weekSummary(punches, "2026-12-14", chicagoLocalToUtc(2026, 12, 18, 18, 0));
  assert.equal(summary.total, 35);
  assert.equal(summary.flag, "approaching");
  assert.equal(summary.overtime, 0);
});

test("overnight shift splits across Chicago midnights", () => {
  const punches = [
    punch(1, "clock_in", "2026-12-18 22:00"),
    punch(2, "clock_out", "2026-12-19 02:00"),
  ];
  const summary = weekSummary(punches, "2026-12-14", chicagoLocalToUtc(2026, 12, 19, 8, 0));
  assert.equal(summary.days[4].hours, 2);
  assert.equal(summary.days[5].hours, 2);
});

test("biweekly period uses the stored Monday anchor", () => {
  const date = chicagoLocalToUtc(2026, 12, 20, 15, 0);
  const period = payPeriodContaining(date, "biweekly", "2026-12-14");
  assert.deepEqual(period, { start: "2026-12-14", end: "2026-12-27" });
});

test("pay period overtime is counted inside each Monday week", () => {
  const punches = [];
  let id = 1;
  for (const day of ["14", "15", "16", "17", "18"]) {
    punches.push(punch(id++, "clock_in", `2026-12-${day} 07:00`));
    punches.push(punch(id++, "clock_out", `2026-12-${day} 16:00`));
  }
  const summary = periodSummary(
    punches,
    "2026-12-14",
    "2026-12-27",
    chicagoLocalToUtc(2026, 12, 20, 12, 0),
  );
  assert.equal(summary.total, 45);
  assert.equal(summary.regular, 40);
  assert.equal(summary.overtime, 5);
});

test("missed clock-out and long shifts raise exceptions", () => {
  const punches = [punch(1, "clock_in", "2026-12-19 07:00")];
  const now = chicagoLocalToUtc(2026, 12, 20, 9, 0);
  const alerts = findExceptions({ name: "Tom Keller" }, punches, now);
  assert.ok(alerts.some((alert) => alert.code === "missed_clock_out"));
  assert.ok(alerts.some((alert) => alert.code === "long_open_shift"));
});

test("impossible punch order is rejected", () => {
  const punches = [
    punch(1, "clock_in", "2026-12-14 07:00"),
    punch(2, "clock_in", "2026-12-14 08:00"),
  ];
  assert.match(sequenceError(punches), /Clock-in/);
});
