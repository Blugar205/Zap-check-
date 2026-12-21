import { sql } from "./db.js";
import { DEPARTMENTS } from "./hours.js";
import { hashPin, lookupPin, newPepper } from "./pins.js";
import {
  addDaysYmd,
  chicagoLocalToUtc,
  parseYmd,
  todayYmd,
  weekStartYmd,
} from "./time.js";

export const DEMO_MANAGER_PIN = "2580";

const DEMO_EMPLOYEES = [
  { name: "Marcus Hale", department: DEPARTMENTS[0], pin: "1001", rate: 22.5, pattern: "marcus" },
  { name: "Dana Ruiz", department: DEPARTMENTS[0], pin: "1002", rate: 20, pattern: "dana" },
  { name: "Chris Nguyen", department: DEPARTMENTS[0], pin: "1003", rate: 18.75, pattern: "chris" },
  { name: "Aisha Brooks", department: DEPARTMENTS[1], pin: "2001", rate: 21, pattern: "aisha" },
  { name: "Tom Keller", department: DEPARTMENTS[1], pin: "2002", rate: 19.5, pattern: "tom" },
  { name: "Riley Chen", department: DEPARTMENTS[1], pin: "2003", rate: 18, pattern: "riley" },
  { name: "Jordan Blake", department: DEPARTMENTS[2], pin: "3001", rate: 20.25, pattern: "jordan" },
  { name: "Sam Okonkwo", department: DEPARTMENTS[2], pin: "3002", rate: 17.5, pattern: "sam" },
  { name: "Pat Morales", department: DEPARTMENTS[2], pin: "3003", rate: 19, pattern: "pat" },
];

export async function ensureSettings() {
  const rows = await sql("select key, value from settings");
  const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  if (!map.pin_pepper) {
    const pepper = newPepper();
    await sql("insert into settings (key, value) values ($1, $2) on conflict (key) do nothing", [
      "pin_pepper",
      pepper,
    ]);
  }
  if (!map.manager_pin_hash) {
    const pepper = (await sql("select value from settings where key = $1", ["pin_pepper"]))[0].value;
    await sql("insert into settings (key, value) values ($1, $2) on conflict (key) do nothing", [
      "manager_pin_hash",
      await hashPin(DEMO_MANAGER_PIN),
    ]);
    await sql("insert into settings (key, value) values ($1, $2) on conflict (key) do nothing", [
      "manager_pin_lookup",
      lookupPin(DEMO_MANAGER_PIN, pepper),
    ]);
  }
  const defaults = {
    pay_period: "biweekly",
    pay_anchor: weekStartYmd(new Date()),
    manager_name: "Shop Manager",
    demo_seeded: "false",
  };
  for (const [key, value] of Object.entries(defaults)) {
    await sql("insert into settings (key, value) values ($1, $2) on conflict (key) do nothing", [key, value]);
  }
}

export async function readSettings() {
  const rows = await sql("select key, value from settings");
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function seedDemoIfEmpty() {
  await ensureSettings();
  const count = await sql("select count(*)::int as n from employees");
  if (count[0].n > 0) return false;
  await insertDemo(new Date());
  return true;
}

export async function clearDemoData() {
  await sql("delete from pay_notes where employee_id in (select id from employees where is_demo)");
  await sql("delete from audit_log where is_demo or employee_id in (select id from employees where is_demo)");
  await sql("delete from punches where is_demo or employee_id in (select id from employees where is_demo)");
  await sql("delete from employees where is_demo");
  await sql(
    "insert into settings (key, value) values ('demo_seeded', 'false') on conflict (key) do update set value = excluded.value",
  );
}

export async function restoreDemoData() {
  await clearDemoData();
  const settings = await readSettings();
  const pins = ["1001", "1002", "1003", "2001", "2002", "2003", "3001", "3002", "3003"];
  for (const pin of pins) {
    const lookup = lookupPin(pin, settings.pin_pepper);
    const clash = await sql("select id from employees where active and pin_lookup = $1", [lookup]);
    if (clash.length) {
      const error = new Error("A current employee already uses a demo PIN. Change that PIN, then restore demo data.");
      error.status = 409;
      throw error;
    }
  }
  await insertDemo(new Date());
}

async function insertDemo(now) {
  const settings = await readSettings();
  const ids = {};
  for (const person of DEMO_EMPLOYEES) {
    const rows = await sql(
      `insert into employees (name, department, pin_hash, pin_lookup, hourly_rate, active, is_demo)
       values ($1, $2, $3, $4, $5, true, true)
       returning id`,
      [
        person.name,
        person.department,
        await hashPin(person.pin),
        lookupPin(person.pin, settings.pin_pepper),
        person.rate,
      ],
    );
    ids[person.pattern] = rows[0].id;
  }

  const weekStart = weekStartYmd(now);
  const today = todayYmd(now);
  const yesterday = addDaysYmd(today, -1);
  const punches = [];

  for (let i = 0; i < 7; i += 1) {
    const day = addDaysYmd(weekStart, i);
    if (day >= today) break;
    const weekday = i; // 0 Monday
    for (const person of DEMO_EMPLOYEES) {
      punches.push(...planPastDay(person, day, weekday, now));
    }
  }

  if (yesterday < weekStart) {
    punches.push(...missedPunch("jordan", DEPARTMENTS[2], yesterday, now));
  }

  for (const person of DEMO_EMPLOYEES) {
    punches.push(...planToday(person, today, now));
  }

  for (const punch of punches) {
    await sql(
      `insert into punches (employee_id, punch_type, punched_at, department, source, is_demo)
       values ($1, $2, $3, $4, 'seed', true)`,
      [ids[punch.who], punch.type, punch.at.toISOString(), punch.department],
    );
  }

  await sql(
    "insert into settings (key, value) values ('demo_seeded', 'true') on conflict (key) do update set value = excluded.value",
  );
}

function planPastDay(person, day, weekday, now) {
  const dept = person.department;
  const who = person.pattern;
  const closed = (startH, startM, endH, endM, lunch = true) => {
    const events = [at(day, startH, startM, "clock_in")];
    if (lunch) {
      events.push(at(day, 12, 0, "break_start"), at(day, 12, 30, "break_end"));
    }
    events.push(at(day, endH, endM, "clock_out"));
    return events.filter((event) => event.at <= now).map((event) => ({ ...event, who, department: dept }));
  };

  if (who === "jordan" && day === addDaysYmd(todayYmd(now), -1)) {
    return missedPunch(who, dept, day, now);
  }
  if (who === "tom") return weekday === 4 ? closed(6, 0, 17, 0) : [];
  if (weekday >= 5) {
    if (who === "chris" && weekday === 5) return closed(8, 0, 12, 30, false);
    return [];
  }
  if (who === "chris") return closed(7, 0, 15, 30);
  if (who === "pat") return closed(7, 0, 15, 0);
  if (who === "jordan") return closed(7, 30, 15, 0);
  if (weekday === 4) return [];
  return closed(7, 0, 15, 0);
}

function planToday(person, day, now) {
  const who = person.pattern;
  const dept = person.department;
  if (who === "marcus") return relativeShift(who, dept, now, [[180, "clock_in"]]);
  if (who === "dana") return relativeShift(who, dept, now, [[210, "clock_in"], [25, "break_start"]]);
  if (who === "aisha") return relativeShift(who, dept, now, [[140, "clock_in"]]);
  if (who === "riley") {
    return relativeShift(who, dept, now, [
      [300, "clock_in"],
      [190, "break_start"],
      [160, "break_end"],
      [40, "clock_out"],
    ]);
  }
  if (who === "sam") return relativeShift(who, dept, now, [[260, "clock_in"], [80, "clock_out"]]);
  return [];
}

function missedPunch(who, department, day, now) {
  const start = at(day, 16, 0, "clock_in");
  if (start.at > now) return [];
  return [{ ...start, who, department }];
}

function relativeShift(who, department, now, steps) {
  const dayStart = at(todayYmd(now), 0, 0, "clock_in").at;
  const events = [];
  for (const [minutesAgo, type] of steps) {
    let when = new Date(now.getTime() - minutesAgo * 60000);
    if (when < dayStart) when = new Date(dayStart.getTime() + events.length * 60000);
    if (when > now) continue;
    if (events.length && when <= events[events.length - 1].at) {
      when = new Date(events[events.length - 1].at.getTime() + 60000);
    }
    if (when > now) continue;
    events.push({ type, at: when, who, department });
  }
  return events;
}

function at(day, hour, minute, type) {
  const parts = parseYmd(day);
  return {
    type,
    at: chicagoLocalToUtc(parts.year, parts.month, parts.day, hour, minute, 0),
  };
}
