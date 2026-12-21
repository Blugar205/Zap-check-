import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { sql } from "./db.js";
import {
  DEPARTMENTS,
  allowedActions,
  deriveState,
  findExceptions,
  hoursOnDay,
  periodSummary,
  sequenceError,
  weekSummary,
} from "./hours.js";
import { hashPin, hashToken, isPin, lookupPin, newToken, verifyPin } from "./pins.js";
import {
  DEMO_MANAGER_PIN,
  clearDemoData,
  readSettings,
  restoreDemoData,
  seedDemoIfEmpty,
} from "./seed.js";
import {
  TZ,
  addDaysYmd,
  formatClock,
  fromDatetimeLocalValue,
  payPeriodContaining,
  roundHours,
  todayYmd,
  weekStartYmd,
} from "./time.js";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..", "public");
const port = Number(process.env.PORT || 4173);
const attempts = new Map();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

await seedDemoIfEmpty();

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res, url);
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    sendJson(res, status, { error: status >= 500 ? "Something went wrong." : error.message });
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Steel City time clock on http://127.0.0.1:${port}`);
});

async function handleApi(req, res, url) {
  if (!sameOriginWrite(req)) {
    sendJson(res, 403, { error: "Request blocked." });
    return;
  }

  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /api/clock") {
    const now = new Date();
    sendJson(res, 200, {
      timezone: TZ,
      now: now.toISOString(),
      label: formatClock(now),
      today: todayYmd(now),
      weekStart: weekStartYmd(now),
    });
    return;
  }

  if (route === "GET /api/floor") {
    sendJson(res, 200, { employees: await floorBoard(new Date()) });
    return;
  }

  if (route === "GET /api/demo-hint") {
    const settings = await readSettings();
    const demo = settings.demo_seeded === "true";
    sendJson(res, 200, {
      demo,
      managerPin: demo ? DEMO_MANAGER_PIN : null,
      employees: demo
        ? [
            { name: "Marcus Hale", pin: "1001" },
            { name: "Dana Ruiz", pin: "1002" },
            { name: "Tom Keller", pin: "2002" },
            { name: "Jordan Blake", pin: "3001" },
          ]
        : [],
    });
    return;
  }

  if (route === "POST /api/kiosk/lookup") {
    const body = await readJson(req);
    guardAttempts(req);
    const employee = await employeeByPin(body.pin);
    if (!employee) {
      noteFailure(req);
      sendJson(res, 401, { error: "PIN not recognized." });
      return;
    }
    clearFailures(req);
    sendJson(res, 200, await employeeCard(employee, new Date()));
    return;
  }

  if (route === "POST /api/kiosk/punch") {
    const body = await readJson(req);
    guardAttempts(req);
    const employee = await employeeByPin(body.pin);
    if (!employee) {
      noteFailure(req);
      sendJson(res, 401, { error: "PIN not recognized." });
      return;
    }
    clearFailures(req);
    const card = await recordPunch(employee, body, "kiosk");
    sendJson(res, 200, card);
    return;
  }

  if (route === "POST /api/manager/login") {
    const body = await readJson(req);
    guardAttempts(req);
    const settings = await readSettings();
    const ok = isPin(body.pin) && (await verifyPin(body.pin, settings.manager_pin_hash));
    if (!ok) {
      noteFailure(req);
      sendJson(res, 401, { error: "Manager PIN not recognized." });
      return;
    }
    clearFailures(req);
    const token = newToken();
    const expires = new Date(Date.now() + 12 * 3600000);
    await sql("insert into sessions (token_hash, expires_at) values ($1, $2)", [
      hashToken(token),
      expires.toISOString(),
    ]);
    res.setHeader(
      "Set-Cookie",
      `tc_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${12 * 3600}`,
    );
    sendJson(res, 200, { ok: true, managerName: settings.manager_name });
    return;
  }

  if (route === "POST /api/manager/logout") {
    const token = readCookie(req, "tc_session");
    if (token) await sql("delete from sessions where token_hash = $1", [hashToken(token)]);
    res.setHeader("Set-Cookie", "tc_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
    sendJson(res, 200, { ok: true });
    return;
  }

  if (route === "GET /api/manager/session") {
    const session = await requireManager(req);
    if (!session) {
      sendJson(res, 200, { ok: false });
      return;
    }
    const settings = await readSettings();
    sendJson(res, 200, { ok: true, managerName: settings.manager_name });
    return;
  }

  const manager = await requireManager(req);
  if (url.pathname.startsWith("/api/manager/") && !manager) {
    sendJson(res, 401, { error: "Manager sign-in required." });
    return;
  }

  if (route === "GET /api/manager/dashboard") {
    sendJson(res, 200, await managerDashboard(new Date()));
    return;
  }

  if (route === "GET /api/manager/timecard") {
    const employeeId = Number(url.searchParams.get("employeeId"));
    const employee = await employeeById(employeeId);
    if (!employee) {
      sendJson(res, 404, { error: "Employee not found." });
      return;
    }
    const from = url.searchParams.get("from") || weekStartYmd(new Date());
    const to = url.searchParams.get("to") || todayYmd(new Date());
    sendJson(res, 200, await timecard(employee, from, to, new Date()));
    return;
  }

  if (route === "POST /api/manager/punches") {
    const body = await readJson(req);
    sendJson(res, 200, await managerAddPunch(body));
    return;
  }

  const punchMatch = /^\/api\/manager\/punches\/(\d+)$/.exec(url.pathname);
  if (punchMatch && req.method === "PATCH") {
    const body = await readJson(req);
    sendJson(res, 200, await managerEditPunch(Number(punchMatch[1]), body));
    return;
  }
  if (punchMatch && req.method === "DELETE") {
    const body = await readJson(req);
    sendJson(res, 200, await managerVoidPunch(Number(punchMatch[1]), body));
    return;
  }

  if (route === "GET /api/manager/audit") {
    const rows = await sql(
      `select a.id, a.created_at, a.actor, a.action, a.reason, a.before_json, a.after_json, a.punch_id,
              e.name as employee_name
       from audit_log a
       left join employees e on e.id = a.employee_id
       order by a.created_at desc, a.id desc
       limit 200`,
    );
    sendJson(res, 200, { entries: rows });
    return;
  }

  if (route === "GET /api/manager/payroll") {
    sendJson(res, 200, await payroll(url, new Date()));
    return;
  }

  if (route === "POST /api/manager/payroll/notes") {
    const body = await readJson(req);
    await savePayNote(body);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (route === "GET /api/manager/payroll.csv") {
    const data = await payroll(url, new Date());
    const csv = toCsv(data);
    res.writeHead(200, {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gusto-hours-${data.period.start}-to-${data.period.end}.csv"`,
      "Cache-Control": "no-store",
    });
    res.end(csv);
    return;
  }

  if (route === "GET /api/manager/employees") {
    const rows = await sql(
      `select id, name, department, hourly_rate, active, is_demo
       from employees
       order by active desc, name`,
    );
    sendJson(res, 200, { employees: rows, departments: DEPARTMENTS });
    return;
  }

  if (route === "POST /api/manager/employees") {
    const body = await readJson(req);
    sendJson(res, 200, await addEmployee(body));
    return;
  }

  const employeeMatch = /^\/api\/manager\/employees\/(\d+)$/.exec(url.pathname);
  if (employeeMatch && req.method === "PATCH") {
    const body = await readJson(req);
    sendJson(res, 200, await updateEmployee(Number(employeeMatch[1]), body));
    return;
  }

  if (route === "GET /api/manager/settings") {
    const settings = await readSettings();
    const demo = await sql("select count(*)::int as n from employees where is_demo");
    sendJson(res, 200, {
      payPeriod: settings.pay_period,
      payAnchor: settings.pay_anchor,
      managerName: settings.manager_name,
      demoEmployees: demo[0].n,
      timezone: TZ,
      demoManagerPin: settings.demo_seeded === "true" ? DEMO_MANAGER_PIN : null,
    });
    return;
  }

  if (route === "PATCH /api/manager/settings") {
    const body = await readJson(req);
    sendJson(res, 200, await updateSettings(body));
    return;
  }

  if (route === "POST /api/manager/demo/clear") {
    await clearDemoData();
    sendJson(res, 200, { ok: true });
    return;
  }

  if (route === "POST /api/manager/demo/restore") {
    await restoreDemoData();
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { error: "Not found." });
}

async function floorBoard(now) {
  const employees = await sql(
    `select id, name, department from employees where active order by name`,
  );
  const board = [];
  for (const employee of employees) {
    const punches = await punchesFor(employee.id);
    const state = deriveState(punches, now);
    board.push({
      id: employee.id,
      name: employee.name,
      department: state.department || employee.department,
      status: state.status,
      statusLabel: state.statusLabel,
    });
  }
  return board;
}

async function employeeCard(employee, now) {
  const punches = await punchesFor(employee.id);
  const state = deriveState(punches, now);
  const week = weekSummary(punches, weekStartYmd(now), now);
  return {
    id: employee.id,
    name: employee.name,
    department: employee.department,
    shiftDepartment: state.department || employee.department,
    status: state.status,
    statusLabel: state.statusLabel,
    shiftStart: state.shiftStart,
    shiftHours: roundHours(state.shiftHours),
    todayHours: roundHours(hoursOnDay(punches, todayYmd(now), now)),
    weekHours: week.total,
    weekRegular: week.regular,
    weekOvertime: week.overtime,
    weekFlag: week.flag,
    hoursToForty: roundHours(Math.max(0, 40 - week.total)),
    actions: allowedActions(state.status),
    departments: DEPARTMENTS,
    lastPunch: state.lastPunch
      ? { type: state.lastPunch.punch_type, at: state.lastPunch.punched_at }
      : null,
  };
}

async function recordPunch(employee, body, source) {
  const action = body.action;
  const punches = await punchesFor(employee.id);
  const state = deriveState(punches, new Date());
  if (!allowedActions(state.status).includes(action)) {
    const error = new Error("That punch is not available right now.");
    error.status = 409;
    throw error;
  }
  let department = null;
  if (action === "clock_in") {
    department = DEPARTMENTS.includes(body.department) ? body.department : employee.department;
  }
  await sql(
    `insert into punches (employee_id, punch_type, punched_at, department, source)
     values ($1, $2, $3, $4, $5)`,
    [employee.id, action, new Date().toISOString(), department, source],
  );
  return employeeCard(employee, new Date());
}

async function managerDashboard(now) {
  const employees = await sql(
    `select id, name, department, hourly_rate, active from employees where active order by name`,
  );
  const onClock = [];
  const watchlist = [];
  const exceptions = [];
  const weekStart = weekStartYmd(now);

  for (const employee of employees) {
    const punches = await punchesFor(employee.id);
    const state = deriveState(punches, now);
    const week = weekSummary(punches, weekStart, now);
    if (state.open) {
      onClock.push({
        id: employee.id,
        name: employee.name,
        department: state.department || employee.department,
        status: state.status,
        statusLabel: state.statusLabel,
        shiftStart: state.shiftStart,
        shiftHours: roundHours(state.shiftHours),
        todayHours: roundHours(hoursOnDay(punches, todayYmd(now), now)),
        weekHours: week.total,
      });
    }
    if (week.flag !== "ok") {
      const rate = employee.hourly_rate == null ? null : Number(employee.hourly_rate);
      watchlist.push({
        id: employee.id,
        name: employee.name,
        department: employee.department,
        flag: week.flag,
        weekHours: week.total,
        regular: week.regular,
        overtime: week.overtime,
        days: week.days,
        otCost: rate == null ? null : roundHours(week.overtime * rate * 1.5),
      });
    }
    for (const alert of findExceptions(employee, punches, now)) {
      exceptions.push({ ...alert, employeeId: employee.id, employeeName: employee.name });
    }
  }

  watchlist.sort((a, b) => b.weekHours - a.weekHours);
  onClock.sort((a, b) => b.shiftHours - a.shiftHours);
  return {
    now: now.toISOString(),
    label: formatClock(now),
    weekStart,
    weekEnd: addDaysYmd(weekStart, 6),
    onClock,
    watchlist,
    exceptions,
  };
}

async function timecard(employee, from, to, now) {
  const punches = await sql(
    `select id, punch_type, punched_at, department, note, source, voided
     from punches
     where employee_id = $1
       and punched_at >= $2
       and punched_at < $3
     order by punched_at, id`,
    [employee.id, startIso(from), startIso(addDaysYmd(to, 1))],
  );
  const active = await punchesFor(employee.id);
  return {
    employee: {
      id: employee.id,
      name: employee.name,
      department: employee.department,
    },
    from,
    to,
    punches,
    week: weekSummary(active, weekStartYmd(now), now),
    status: deriveState(active, now),
  };
}

async function managerAddPunch(body) {
  const reason = requireReason(body.reason);
  const employee = await employeeById(Number(body.employeeId));
  if (!employee) {
    const error = new Error("Employee not found.");
    error.status = 404;
    throw error;
  }
  const at = parsePunchTime(body.punchedAt);
  const type = body.punchType;
  if (!["clock_in", "clock_out", "break_start", "break_end"].includes(type)) {
    const error = new Error("Choose a punch type.");
    error.status = 400;
    throw error;
  }
  const department = type === "clock_in"
    ? (DEPARTMENTS.includes(body.department) ? body.department : employee.department)
    : null;
  const inserted = await sql(
    `insert into punches (employee_id, punch_type, punched_at, department, note, source)
     values ($1, $2, $3, $4, $5, 'manager')
     returning id, punch_type, punched_at, department, note, source, voided`,
    [employee.id, type, at.toISOString(), department, reason],
  );
  await assertSequence(employee.id);
  const settings = await readSettings();
  await sql(
    `insert into audit_log (actor, employee_id, punch_id, action, reason, after_json)
     values ($1, $2, $3, 'add', $4, $5)`,
    [settings.manager_name, employee.id, inserted[0].id, reason, JSON.stringify(inserted[0])],
  );
  return { punch: inserted[0] };
}

async function managerEditPunch(punchId, body) {
  const reason = requireReason(body.reason);
  const existing = await punchById(punchId);
  if (!existing || existing.voided) {
    const error = new Error("Punch not found.");
    error.status = 404;
    throw error;
  }
  const at = body.punchedAt ? parsePunchTime(body.punchedAt) : new Date(existing.punched_at);
  const type = body.punchType || existing.punch_type;
  if (!["clock_in", "clock_out", "break_start", "break_end"].includes(type)) {
    const error = new Error("Choose a punch type.");
    error.status = 400;
    throw error;
  }
  const department = type === "clock_in"
    ? (DEPARTMENTS.includes(body.department) ? body.department : existing.department)
    : null;
  const updated = await sql(
    `update punches
     set punch_type = $2, punched_at = $3, department = $4, note = $5, source = 'manager'
     where id = $1
     returning id, employee_id, punch_type, punched_at, department, note, source, voided`,
    [punchId, type, at.toISOString(), department, reason],
  );
  try {
    await assertSequence(existing.employee_id);
  } catch (error) {
    await sql(
      `update punches
       set punch_type = $2, punched_at = $3, department = $4, note = $5, source = $6
       where id = $1`,
      [punchId, existing.punch_type, existing.punched_at, existing.department, existing.note, existing.source],
    );
    throw error;
  }
  const settings = await readSettings();
  await sql(
    `insert into audit_log (actor, employee_id, punch_id, action, reason, before_json, after_json)
     values ($1, $2, $3, 'edit', $4, $5, $6)`,
    [
      settings.manager_name,
      existing.employee_id,
      punchId,
      reason,
      JSON.stringify(existing),
      JSON.stringify(updated[0]),
    ],
  );
  return { punch: updated[0] };
}

async function managerVoidPunch(punchId, body) {
  const reason = requireReason(body.reason);
  const existing = await punchById(punchId);
  if (!existing || existing.voided) {
    const error = new Error("Punch not found.");
    error.status = 404;
    throw error;
  }
  await sql("update punches set voided = true, note = $2 where id = $1", [punchId, reason]);
  try {
    await assertSequence(existing.employee_id);
  } catch (error) {
    await sql("update punches set voided = false, note = $2 where id = $1", [punchId, existing.note]);
    throw error;
  }
  const settings = await readSettings();
  await sql(
    `insert into audit_log (actor, employee_id, punch_id, action, reason, before_json, after_json)
     values ($1, $2, $3, 'void', $4, $5, $6)`,
    [
      settings.manager_name,
      existing.employee_id,
      punchId,
      reason,
      JSON.stringify(existing),
      JSON.stringify({ ...existing, voided: true }),
    ],
  );
  return { ok: true };
}

async function payroll(url, now) {
  const settings = await readSettings();
  const mode = url.searchParams.get("period") || settings.pay_period || "biweekly";
  const dateParam = url.searchParams.get("date");
  const anchorDate = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
    ? fromDatetimeLocalValue(`${dateParam}T12:00`)
    : now;
  const period = payPeriodContaining(
    Number.isNaN(anchorDate.getTime()) ? now : anchorDate,
    mode === "weekly" ? "weekly" : "biweekly",
    settings.pay_anchor,
  );
  if (url.searchParams.get("start") && url.searchParams.get("end")) {
    period.start = url.searchParams.get("start");
    period.end = url.searchParams.get("end");
  }
  const employees = await sql(
    `select id, name, department, hourly_rate, active from employees order by name`,
  );
  const notes = await sql(
    `select employee_id, pto_hours, notes from pay_notes where period_start = $1`,
    [period.start],
  );
  const noteMap = Object.fromEntries(notes.map((row) => [row.employee_id, row]));
  const rows = [];
  for (const employee of employees) {
    const punches = await punchesFor(employee.id);
    const summary = periodSummary(punches, period.start, period.end, now);
    if (!employee.active && summary.total === 0) continue;
    const note = noteMap[employee.id] || { pto_hours: 0, notes: "" };
    const rate = employee.hourly_rate == null ? null : Number(employee.hourly_rate);
    rows.push({
      id: employee.id,
      name: employee.name,
      department: employee.department,
      regular: summary.regular,
      overtime: summary.overtime,
      total: summary.total,
      pto: Number(note.pto_hours) || 0,
      notes: note.notes || "",
      hourlyRate: rate,
      otCost: rate == null ? null : roundHours(summary.overtime * rate * 1.5),
      active: employee.active,
    });
  }
  return { period, mode: mode === "weekly" ? "weekly" : "biweekly", rows, timezone: TZ };
}

async function savePayNote(body) {
  const employeeId = Number(body.employeeId);
  const periodStart = body.periodStart;
  if (!employeeId || !/^\d{4}-\d{2}-\d{2}$/.test(periodStart || "")) {
    const error = new Error("Pay note is missing an employee or period.");
    error.status = 400;
    throw error;
  }
  const pto = Number(body.pto);
  if (!Number.isFinite(pto) || pto < 0 || pto > 200) {
    const error = new Error("PTO hours must be between 0 and 200.");
    error.status = 400;
    throw error;
  }
  const notes = String(body.notes || "").slice(0, 500);
  await sql(
    `insert into pay_notes (employee_id, period_start, pto_hours, notes)
     values ($1, $2, $3, $4)
     on conflict (employee_id, period_start)
     do update set pto_hours = excluded.pto_hours, notes = excluded.notes`,
    [employeeId, periodStart, pto, notes],
  );
}

function toCsv(data) {
  const header = [
    "employee_name",
    "department",
    "regular_hours",
    "overtime_hours",
    "pto_hours",
    "notes",
    "pay_period_start",
    "pay_period_end",
  ];
  const lines = [header.join(",")];
  for (const row of data.rows) {
    lines.push(
      [
        row.name,
        row.department,
        row.regular.toFixed(2),
        row.overtime.toFixed(2),
        Number(row.pto).toFixed(2),
        row.notes,
        data.period.start,
        data.period.end,
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

function csvCell(value) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

async function addEmployee(body) {
  const name = String(body.name || "").trim();
  const department = body.department;
  const pin = body.pin;
  if (name.length < 2 || name.length > 80) {
    const error = new Error("Enter the employee name.");
    error.status = 400;
    throw error;
  }
  if (!DEPARTMENTS.includes(department)) {
    const error = new Error("Choose a department.");
    error.status = 400;
    throw error;
  }
  if (!isPin(pin)) {
    const error = new Error("PIN must be 4 digits.");
    error.status = 400;
    throw error;
  }
  const rate = parseRate(body.hourlyRate);
  const settings = await readSettings();
  await assertPinFree(pin, settings.pin_pepper, null);
  const rows = await sql(
    `insert into employees (name, department, pin_hash, pin_lookup, hourly_rate, active, is_demo)
     values ($1, $2, $3, $4, $5, true, false)
     returning id, name, department, hourly_rate, active`,
    [name, department, await hashPin(pin), lookupPin(pin, settings.pin_pepper), rate],
  );
  return { employee: rows[0] };
}

async function updateEmployee(id, body) {
  const employee = await employeeById(id);
  if (!employee) {
    const error = new Error("Employee not found.");
    error.status = 404;
    throw error;
  }
  const name = body.name == null ? employee.name : String(body.name).trim();
  const department = body.department == null ? employee.department : body.department;
  const active = body.active == null ? employee.active : Boolean(body.active);
  if (name.length < 2) {
    const error = new Error("Enter the employee name.");
    error.status = 400;
    throw error;
  }
  if (!DEPARTMENTS.includes(department)) {
    const error = new Error("Choose a department.");
    error.status = 400;
    throw error;
  }
  let pinHash = employee.pin_hash;
  let pinLookup = employee.pin_lookup;
  if (body.pin) {
    if (!isPin(body.pin)) {
      const error = new Error("PIN must be 4 digits.");
      error.status = 400;
      throw error;
    }
    const settings = await readSettings();
    await assertPinFree(body.pin, settings.pin_pepper, id);
    pinHash = await hashPin(body.pin);
    pinLookup = lookupPin(body.pin, settings.pin_pepper);
  }
  const rate = body.hourlyRate === undefined ? employee.hourly_rate : parseRate(body.hourlyRate);
  const rows = await sql(
    `update employees
     set name = $2, department = $3, pin_hash = $4, pin_lookup = $5, hourly_rate = $6, active = $7
     where id = $1
     returning id, name, department, hourly_rate, active`,
    [id, name, department, pinHash, pinLookup, rate, active],
  );
  return { employee: rows[0] };
}

async function updateSettings(body) {
  const settings = await readSettings();
  if (body.payPeriod) {
    if (!["weekly", "biweekly"].includes(body.payPeriod)) {
      const error = new Error("Pay period must be weekly or biweekly.");
      error.status = 400;
      throw error;
    }
    await setSetting("pay_period", body.payPeriod);
  }
  if (body.payAnchor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.payAnchor)) {
      const error = new Error("Pay anchor must be a date.");
      error.status = 400;
      throw error;
    }
    await setSetting("pay_anchor", body.payAnchor);
  }
  if (body.managerName) {
    const name = String(body.managerName).trim().slice(0, 80);
    if (name) await setSetting("manager_name", name);
  }
  if (body.managerPin) {
    if (!isPin(body.managerPin)) {
      const error = new Error("Manager PIN must be 4 digits.");
      error.status = 400;
      throw error;
    }
    if (!isPin(body.currentPin) || !(await verifyPin(body.currentPin, settings.manager_pin_hash))) {
      const error = new Error("Current manager PIN is required to change it.");
      error.status = 403;
      throw error;
    }
    await setSetting("manager_pin_hash", await hashPin(body.managerPin));
    await setSetting("manager_pin_lookup", lookupPin(body.managerPin, settings.pin_pepper));
    await setSetting("demo_seeded", "false");
  }
  return { ok: true };
}

async function employeeByPin(pin) {
  if (!isPin(pin)) return null;
  const settings = await readSettings();
  const rows = await sql(
    `select id, name, department, pin_hash, hourly_rate, active
     from employees
     where active and pin_lookup = $1`,
    [lookupPin(pin, settings.pin_pepper)],
  );
  const employee = rows[0];
  if (!employee) return null;
  if (!(await verifyPin(pin, employee.pin_hash))) return null;
  return employee;
}

async function employeeById(id) {
  if (!Number.isInteger(id) || id <= 0) return null;
  const rows = await sql(
    `select id, name, department, pin_hash, pin_lookup, hourly_rate, active
     from employees where id = $1`,
    [id],
  );
  return rows[0] || null;
}

async function punchesFor(employeeId) {
  return sql(
    `select id, punch_type, punched_at, department, voided
     from punches
     where employee_id = $1 and voided = false
     order by punched_at, id`,
    [employeeId],
  );
}

async function punchById(id) {
  const rows = await sql(
    `select id, employee_id, punch_type, punched_at, department, note, source, voided
     from punches where id = $1`,
    [id],
  );
  return rows[0] || null;
}

async function assertSequence(employeeId) {
  const problem = sequenceError(await punchesFor(employeeId));
  if (problem) {
    const error = new Error(problem);
    error.status = 409;
    throw error;
  }
}

async function assertPinFree(pin, pepper, exceptId) {
  const lookup = lookupPin(pin, pepper);
  const rows = await sql("select id from employees where active and pin_lookup = $1", [lookup]);
  if (rows.some((row) => row.id !== exceptId)) {
    const error = new Error("That PIN is already assigned.");
    error.status = 409;
    throw error;
  }
  const settings = await readSettings();
  if (lookup === settings.manager_pin_lookup) {
    const error = new Error("That PIN is reserved for the manager.");
    error.status = 409;
    throw error;
  }
}

function parseRate(value) {
  if (value == null || value === "") return null;
  const rate = Number(value);
  if (!Number.isFinite(rate) || rate < 0 || rate > 500) {
    const error = new Error("Hourly rate must be between 0 and 500.");
    error.status = 400;
    throw error;
  }
  return Math.round(rate * 100) / 100;
}

function requireReason(reason) {
  const text = String(reason || "").trim();
  if (text.length < 3 || text.length > 300) {
    const error = new Error("Enter a reason of at least 3 characters.");
    error.status = 400;
    throw error;
  }
  return text;
}

function parsePunchTime(value) {
  if (typeof value !== "string") {
    const error = new Error("Enter the punch time.");
    error.status = 400;
    throw error;
  }
  const local = fromDatetimeLocalValue(value);
  if (local) return local;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    const error = new Error("Enter a valid punch time.");
    error.status = 400;
    throw error;
  }
  return parsed;
}

function startIso(ymdStr) {
  return fromDatetimeLocalValue(`${ymdStr}T00:00`)?.toISOString();
}

async function setSetting(key, value) {
  await sql(
    `insert into settings (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value`,
    [key, value],
  );
}

async function requireManager(req) {
  const token = readCookie(req, "tc_session");
  if (!token) return null;
  const rows = await sql(
    "select token_hash from sessions where token_hash = $1 and expires_at > now()",
    [hashToken(token)],
  );
  return rows[0] || null;
}

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function sameOriginWrite(req) {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none") return false;
  return true;
}

function guardAttempts(req) {
  const key = req.socket.remoteAddress || "local";
  const entry = attempts.get(key);
  if (entry && entry.lockedUntil > Date.now()) {
    const error = new Error("Too many PIN attempts. Wait a minute and try again.");
    error.status = 429;
    throw error;
  }
}

function noteFailure(req) {
  const key = req.socket.remoteAddress || "local";
  const entry = attempts.get(key) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= 8) {
    entry.lockedUntil = Date.now() + 60000;
    entry.count = 0;
  }
  attempts.set(key, entry);
}

function clearFailures(req) {
  attempts.delete(req.socket.remoteAddress || "local");
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 20000) {
      const error = new Error("Request is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be JSON.");
    error.status = 400;
    throw error;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function serveStatic(req, res, url) {
  let pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const file = join(root, safe);
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    const data = await readFile(join(root, "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(data);
  }
}
