const app = document.querySelector("#app");

const state = {
  view: "kiosk",
  pin: "",
  employee: null,
  department: null,
  floor: [],
  clock: null,
  hint: null,
  manager: null,
  tab: "floor",
  dashboard: null,
  employees: [],
  departments: [],
  audit: [],
  payroll: null,
  settings: null,
  timecard: null,
  message: "",
  error: "",
  payMode: "biweekly",
};

const labels = {
  clock_in: "Clock In",
  clock_out: "Clock Out",
  break_start: "Start Lunch / Break",
  break_end: "End Lunch / Break",
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const type = response.headers.get("content-type") || "";
  const body = type.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const error = new Error(body.error || "Request failed.");
    error.status = response.status;
    throw error;
  }
  return body;
}

function hours(value) {
  return Number(value || 0).toFixed(2);
}

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function statusClass(status) {
  if (status === "in") return "in";
  if (status === "break") return "break";
  return "out";
}

async function refreshClock() {
  state.clock = await api("/api/clock");
  const clock = document.querySelector("[data-clock]");
  if (clock && state.clock) clock.textContent = state.clock.label;
}

async function loadFloor() {
  const data = await api("/api/floor");
  state.floor = data.employees;
}

function render() {
  if (state.view === "manager-login") renderManagerLogin();
  else if (state.view === "manager") renderManager();
  else if (state.view === "employee") renderEmployee();
  else renderKiosk();
}

function topbar(extra = "") {
  return `
    <header class="topbar">
      <div class="brand">
        <strong>Steel City Creative LLC</strong>
        <span>Time clock · America/Chicago</span>
      </div>
      <div class="clock">
        <div class="time" data-clock>${esc(state.clock?.label || "")}</div>
        <div class="muted">Mon–Sun overtime week</div>
      </div>
    </header>
    ${extra}
  `;
}

function renderKiosk() {
  const dots = [0, 1, 2, 3]
    .map((i) => `<span class="pin-dot ${state.pin.length > i ? "filled" : ""}"></span>`)
    .join("");
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "enter"];
  const pad = keys
    .map((key) => {
      if (key === "clear") return `<button type="button" class="warn" data-key="clear">Clear</button>`;
      if (key === "enter") return `<button type="button" class="go" data-key="enter">Enter</button>`;
      return `<button type="button" data-key="${key}">${key}</button>`;
    })
    .join("");
  const floor = state.floor
    .map(
      (person) => `
        <div class="person">
          <div>
            <strong>${esc(person.name)}</strong>
            <div class="small">${esc(person.department)}</div>
          </div>
          <span class="status ${statusClass(person.status)}">${esc(person.statusLabel)}</span>
        </div>`,
    )
    .join("");
  const hint = state.hint?.demo
    ? `<div class="hint">Sample PINs: ${state.hint.employees
        .map((person) => `${esc(person.name)} ${esc(person.pin)}`)
        .join(" · ")}. Manager PIN is on the manager screen.</div>`
    : "";

  app.innerHTML = `
    <div class="shell">
      ${topbar()}
      <div class="kiosk">
        <section class="panel">
          <h1>Enter PIN</h1>
          <p class="muted">Clock in, start lunch, or clock out. Works on the shop tablet or a phone.</p>
          <div class="pin-display" aria-label="PIN entry">${dots}</div>
          <div class="pad">${pad}</div>
          ${state.error ? `<p class="error">${esc(state.error)}</p>` : ""}
          <div class="toolbar">
            <button type="button" data-go="manager">Manager</button>
          </div>
          ${hint}
        </section>
        <section class="panel">
          <h2>On the floor</h2>
          <div class="floor-list">${floor || `<p class="muted">No active employees.</p>`}</div>
        </section>
      </div>
    </div>
  `;
}

function renderEmployee() {
  const person = state.employee;
  const deptButtons = person.departments
    .map(
      (dept) =>
        `<button type="button" data-dept="${esc(dept)}" class="${state.department === dept ? "selected" : ""}">${esc(dept)}</button>`,
    )
    .join("");
  const actionButtons = person.actions
    .map((action) => {
      const cls = action === "clock_in" ? "clock-in" : action === "clock_out" ? "clock-out" : "break";
      const wide = person.actions.length === 1 ? "wide" : "";
      return `<button type="button" class="${cls} ${wide}" data-action="${action}">${labels[action]}</button>`;
    })
    .join("");
  const flag =
    person.weekFlag === "overtime"
      ? `<div class="banner">You are in overtime this week (${hours(person.weekHours)} hours).</div>`
      : person.weekFlag === "approaching"
        ? `<div class="banner">Approaching overtime: ${hours(person.hoursToForty)} hours left before 40.</div>`
        : `<p class="muted">${hours(person.hoursToForty)} hours left before 40 this week.</p>`;

  app.innerHTML = `
    <div class="shell">
      ${topbar()}
      <section class="panel employee-head">
        <p class="muted">${esc(person.shiftDepartment || person.department)}</p>
        <h1>${esc(person.name)}</h1>
        <span class="status ${statusClass(person.status)}">${esc(person.statusLabel)}</span>
        ${flag}
        <div class="metrics">
          <div class="metric"><span>Today</span><strong>${hours(person.todayHours)}</strong></div>
          <div class="metric"><span>This week</span><strong>${hours(person.weekHours)}</strong></div>
          <div class="metric"><span>Shift</span><strong>${person.status === "out" ? "—" : hours(person.shiftHours)}</strong></div>
        </div>
        ${
          person.status === "out"
            ? `<h2>Department for this shift</h2><div class="dept-picks">${deptButtons}</div>`
            : ""
        }
        <div class="actions">${actionButtons}</div>
        ${state.message ? `<p class="ok">${esc(state.message)}</p>` : ""}
        ${state.error ? `<p class="error">${esc(state.error)}</p>` : ""}
        <div class="toolbar">
          <button type="button" data-go="kiosk">Done</button>
        </div>
      </section>
    </div>
  `;
}

function renderManagerLogin() {
  const dots = [0, 1, 2, 3]
    .map((i) => `<span class="pin-dot ${state.pin.length > i ? "filled" : ""}"></span>`)
    .join("");
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "enter"];
  const pad = keys
    .map((key) => {
      if (key === "clear") return `<button type="button" class="warn" data-key="clear">Clear</button>`;
      if (key === "enter") return `<button type="button" class="go" data-key="enter">Enter</button>`;
      return `<button type="button" data-key="${key}">${key}</button>`;
    })
    .join("");
  app.innerHTML = `
    <div class="shell">
      ${topbar()}
      <section class="panel" style="max-width:420px">
        <h1>Manager PIN</h1>
        <div class="pin-display">${dots}</div>
        <div class="pad">${pad}</div>
        ${state.hint?.managerPin ? `<div class="hint">Sample manager PIN: ${esc(state.hint.managerPin)}</div>` : ""}
        ${state.error ? `<p class="error">${esc(state.error)}</p>` : ""}
        <div class="toolbar"><button type="button" data-go="kiosk">Back to clock</button></div>
      </section>
    </div>
  `;
}

function renderManager() {
  const tabs = [
    ["floor", "Who's On"],
    ["ot", "Overtime"],
    ["alerts", "Alerts"],
    ["cards", "Timecards"],
    ["pay", "Payroll"],
    ["roster", "Roster"],
    ["log", "Approval Log"],
    ["settings", "Settings"],
  ];
  app.innerHTML = `
    <div class="shell">
      ${topbar()}
      <div class="toolbar">
        <button type="button" data-go="kiosk">Clock</button>
        <button type="button" data-logout>Sign out</button>
      </div>
      <nav class="manager-nav">
        ${tabs
          .map(([id, label]) => `<button type="button" data-tab="${id}" class="${state.tab === id ? "active" : ""}">${label}</button>`)
          .join("")}
      </nav>
      ${state.error ? `<p class="error">${esc(state.error)}</p>` : ""}
      ${state.message ? `<p class="ok">${esc(state.message)}</p>` : ""}
      <section class="panel">${managerBody()}</section>
    </div>
    ${editDialog()}
  `;
}

function managerBody() {
  if (state.tab === "floor") return floorTab();
  if (state.tab === "ot") return overtimeTab();
  if (state.tab === "alerts") return alertsTab();
  if (state.tab === "cards") return cardsTab();
  if (state.tab === "pay") return payTab();
  if (state.tab === "roster") return rosterTab();
  if (state.tab === "log") return logTab();
  return settingsTab();
}

function floorTab() {
  const rows = state.dashboard?.onClock || [];
  if (!rows.length) return `<h2>Who's on the clock</h2><p class="muted">Nobody is clocked in.</p>`;
  return `
    <h2>Who's on the clock</h2>
    <div class="stack">
      ${rows
        .map(
          (person) => `
            <div class="rowcard">
              <div>
                <strong>${esc(person.name)}</strong>
                <div class="small">${esc(person.department)} · shift ${hours(person.shiftHours)} hr · today ${hours(person.todayHours)} · week ${hours(person.weekHours)}</div>
              </div>
              <span class="status ${statusClass(person.status)}">${esc(person.statusLabel)}</span>
            </div>`,
        )
        .join("")}
    </div>
  `;
}

function overtimeTab() {
  const rows = state.dashboard?.watchlist || [];
  const week = state.dashboard ? `${state.dashboard.weekStart} to ${state.dashboard.weekEnd}` : "";
  if (!rows.length) {
    return `<h2>Overtime watchlist</h2><p class="muted">No one is at 35 hours yet for ${esc(week)}.</p>`;
  }
  return `
    <h2>Overtime watchlist</h2>
    <p class="muted">Current week ${esc(week)}. Yellow is 35+ hours. Red is 40+ hours.</p>
    <div class="stack">
      ${rows
        .map((person) => {
          const days = person.days
            .map(
              (day) =>
                `<div><span>${esc(day.day.slice(5))}</span><strong>${hours(day.hours)}</strong><span>${day.overtime ? `OT ${hours(day.overtime)}` : "Reg"}</span></div>`,
            )
            .join("");
          return `
            <article class="rowcard watch ${person.flag}" style="grid-template-columns:1fr">
              <div>
                <strong>${esc(person.name)}</strong>
                <span class="status ${person.flag}">${person.flag === "overtime" ? "In OT" : "Approaching OT"}</span>
                <div class="small">${esc(person.department)} · week ${hours(person.weekHours)} · regular ${hours(person.regular)} · OT ${hours(person.overtime)}${person.otCost != null ? ` · OT preview $${Number(person.otCost).toFixed(2)}` : ""}</div>
                <div class="daybars">${days}</div>
              </div>
            </article>`;
        })
        .join("")}
    </div>
  `;
}

function alertsTab() {
  const rows = state.dashboard?.exceptions || [];
  if (!rows.length) return `<h2>Missed punches and exceptions</h2><p class="muted">No open exceptions.</p>`;
  return `
    <h2>Missed punches and exceptions</h2>
    <div class="stack">
      ${rows
        .map(
          (alert) => `
            <div class="rowcard">
              <div>
                <strong>${esc(alert.employeeName)}</strong>
                <div>${esc(alert.message)}</div>
              </div>
              <button type="button" data-open-card="${alert.employeeId}">Edit timecard</button>
            </div>`,
        )
        .join("")}
    </div>
  `;
}

function cardsTab() {
  const options = state.employees
    .map((person) => `<option value="${person.id}" ${state.timecard?.employee.id === person.id ? "selected" : ""}>${esc(person.name)}</option>`)
    .join("");
  const card = state.timecard;
  const punches = card
    ? card.punches
        .map(
          (punch) => `
            <tr>
              <td>${esc(formatWhen(punch.punched_at))}</td>
              <td>${esc(punch.punch_type.replaceAll("_", " "))}</td>
              <td>${esc(punch.department || "")}</td>
              <td>${punch.voided ? "Voided" : esc(punch.source)}</td>
              <td>${
                punch.voided
                  ? ""
                  : `<button type="button" data-edit-punch="${punch.id}">Edit</button>
                     <button type="button" data-void-punch="${punch.id}">Void</button>`
              }</td>
            </tr>`,
        )
        .join("")
    : "";
  return `
    <h2>Timecards</h2>
    <div class="form-grid">
      <label>Employee<select data-card-employee>${options}</select></label>
      <label>Week of<input type="date" data-card-from value="${esc(card?.from || state.clock?.weekStart || "")}" /></label>
    </div>
    <div class="toolbar">
      <button type="button" class="primary" data-load-card>Load timecard</button>
      <button type="button" data-add-punch>Add punch</button>
    </div>
    ${
      card
        ? `<p class="muted">${esc(card.employee.name)} · ${esc(card.status.statusLabel)} · week ${hours(card.week.total)} hours</p>
           <table><thead><tr><th>When</th><th>Punch</th><th>Department</th><th>Source</th><th></th></tr></thead><tbody>${punches}</tbody></table>`
        : `<p class="muted">Choose an employee and load the timecard.</p>`
    }
  `;
}

function payTab() {
  const data = state.payroll;
  if (!data) return `<h2>Pay period summary</h2><p class="muted">Loading…</p>`;
  const rows = data.rows
    .map(
      (row) => `
        <tr>
          <td>${esc(row.name)}<div class="small">${esc(row.department)}</div></td>
          <td>${hours(row.regular)}</td>
          <td>${hours(row.overtime)}</td>
          <td><input data-pto="${row.id}" type="number" min="0" step="0.25" value="${esc(row.pto)}" /></td>
          <td><input data-notes="${row.id}" value="${esc(row.notes)}" /></td>
          <td>${row.otCost == null ? "—" : `$${Number(row.otCost).toFixed(2)}`}</td>
        </tr>`,
    )
    .join("");
  return `
    <h2>Pay period summary</h2>
    <p class="muted">${esc(data.period.start)} to ${esc(data.period.end)} · ${esc(data.mode)}</p>
    <div class="toolbar">
      <button type="button" data-pay-mode="weekly" class="${state.payMode === "weekly" ? "primary" : ""}">Weekly</button>
      <button type="button" data-pay-mode="biweekly" class="${state.payMode === "biweekly" ? "primary" : ""}">Biweekly</button>
      <button type="button" data-save-notes>Save PTO and notes</button>
      <a class="primary" href="/api/manager/payroll.csv?period=${esc(state.payMode)}" style="display:inline-flex;align-items:center;min-height:48px;padding:0 16px;border-radius:14px;text-decoration:none;background:var(--gold);color:var(--gold-ink);font-weight:700">Export Gusto CSV</a>
    </div>
    <table>
      <thead><tr><th>Employee</th><th>Regular</th><th>OT</th><th>PTO</th><th>Notes</th><th>OT cost</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function rosterTab() {
  const deptOptions = state.departments.map((dept) => `<option>${esc(dept)}</option>`).join("");
  const rows = state.employees
    .map(
      (person) => `
        <tr>
          <td>${esc(person.name)}</td>
          <td>${esc(person.department)}</td>
          <td>${person.hourly_rate == null ? "—" : `$${Number(person.hourly_rate).toFixed(2)}`}</td>
          <td>${person.active ? "Active" : "Inactive"}</td>
          <td>
            <button type="button" data-edit-employee="${person.id}">Edit</button>
            <button type="button" data-toggle-employee="${person.id}" data-active="${person.active ? "0" : "1"}">${person.active ? "Deactivate" : "Reactivate"}</button>
          </td>
        </tr>`,
    )
    .join("");
  return `
    <h2>Employee roster</h2>
    <form class="form-grid" data-add-employee>
      <input type="hidden" name="id" value="" />
      <label>Name<input name="name" required maxlength="80" /></label>
      <label>Department<select name="department">${deptOptions}</select></label>
      <label>4-digit PIN<input name="pin" inputmode="numeric" pattern="\\d{4}" maxlength="4" required /></label>
      <label>Hourly rate<input name="hourlyRate" type="number" min="0" step="0.25" /></label>
      <div class="full"><button class="primary" type="submit">Add employee</button></div>
    </form>
    <table>
      <thead><tr><th>Name</th><th>Department</th><th>Rate</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function logTab() {
  const rows = state.audit
    .map(
      (entry) => `
        <tr>
          <td>${esc(formatWhen(entry.created_at))}</td>
          <td>${esc(entry.actor)}</td>
          <td>${esc(entry.employee_name || "")}</td>
          <td>${esc(entry.action)}</td>
          <td>${esc(entry.reason)}</td>
        </tr>`,
    )
    .join("");
  return `
    <h2>Manager approval log</h2>
    <p class="muted">Every timecard add, edit, or void is recorded with who changed it and why.</p>
    <table>
      <thead><tr><th>When</th><th>Who</th><th>Employee</th><th>Action</th><th>Reason</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="5">No edits yet.</td></tr>`}</tbody>
    </table>
  `;
}

function settingsTab() {
  const settings = state.settings || {};
  return `
    <h2>Settings</h2>
    <form class="form-grid" data-settings>
      <label>Manager name<input name="managerName" value="${esc(settings.managerName || "")}" /></label>
      <label>Pay period
        <select name="payPeriod">
          <option value="weekly" ${settings.payPeriod === "weekly" ? "selected" : ""}>Weekly</option>
          <option value="biweekly" ${settings.payPeriod === "biweekly" ? "selected" : ""}>Biweekly</option>
        </select>
      </label>
      <label>Biweekly anchor Monday<input name="payAnchor" type="date" value="${esc(settings.payAnchor || "")}" /></label>
      <label>Current manager PIN<input name="currentPin" inputmode="numeric" maxlength="4" /></label>
      <label>New manager PIN<input name="managerPin" inputmode="numeric" maxlength="4" /></label>
      <div class="full"><button class="primary" type="submit">Save settings</button></div>
    </form>
    <div class="toolbar">
      <button type="button" class="danger" data-clear-demo>Clear Demo Data</button>
      <button type="button" data-restore-demo>Restore Demo Data</button>
    </div>
    <p class="muted">Demo employees on file: ${esc(settings.demoEmployees ?? 0)}. Timezone: ${esc(settings.timezone || "America/Chicago")}.</p>
  `;
}

function editDialog() {
  return `
    <dialog id="punch-dialog">
      <form method="dialog" data-punch-form>
        <h2 data-dialog-title>Edit punch</h2>
        <input type="hidden" name="punchId" />
        <div class="form-grid">
          <label>Type
            <select name="punchType">
              <option value="clock_in">Clock in</option>
              <option value="break_start">Break start</option>
              <option value="break_end">Break end</option>
              <option value="clock_out">Clock out</option>
            </select>
          </label>
          <label>Time<input name="punchedAt" type="datetime-local" required /></label>
          <label class="full">Department
            <select name="department">
              ${state.departments.map((dept) => `<option>${esc(dept)}</option>`).join("")}
            </select>
          </label>
          <label class="full">Reason<input name="reason" required minlength="3" maxlength="300" placeholder="Why is this punch changing?" /></label>
        </div>
        <div class="toolbar">
          <button type="submit" class="primary" value="save">Save</button>
          <button type="submit" value="cancel">Cancel</button>
        </div>
      </form>
    </dialog>
  `;
}

function formatWhen(value) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function localValue(value) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const map = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

async function submitPin() {
  state.error = "";
  if (state.pin.length !== 4) {
    state.error = "Enter a 4-digit PIN.";
    render();
    return;
  }
  try {
    if (state.view === "manager-login") {
      await api("/api/manager/login", { method: "POST", body: JSON.stringify({ pin: state.pin }) });
      state.pin = "";
      state.view = "manager";
      state.tab = "floor";
      await loadManager();
    } else {
      state.employee = await api("/api/kiosk/lookup", { method: "POST", body: JSON.stringify({ pin: state.pin }) });
      state.department = state.employee.department;
      state.view = "employee";
      state.message = "";
    }
  } catch (error) {
    state.error = error.message;
    state.pin = "";
  }
  render();
}

async function loadManager() {
  state.dashboard = await api("/api/manager/dashboard");
  const roster = await api("/api/manager/employees");
  state.employees = roster.employees;
  state.departments = roster.departments;
  state.settings = await api("/api/manager/settings");
  state.payMode = state.settings.payPeriod || "biweekly";
  if (state.tab === "pay") state.payroll = await api(`/api/manager/payroll?period=${state.payMode}`);
  if (state.tab === "log") state.audit = (await api("/api/manager/audit")).entries;
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  try {
    if (button.dataset.key) {
      const key = button.dataset.key;
      if (key === "clear") state.pin = "";
      else if (key === "enter") {
        await submitPin();
        return;
      } else if (state.pin.length < 4) state.pin += key;
      state.error = "";
      render();
      return;
    }
    if (button.dataset.go === "manager") {
      const session = await api("/api/manager/session");
      state.pin = "";
      state.error = "";
      if (session.ok) {
        state.view = "manager";
        await loadManager();
      } else {
        state.view = "manager-login";
      }
      render();
      return;
    }
    if (button.dataset.go === "kiosk") {
      state.view = "kiosk";
      state.employee = null;
      state.pin = "";
      state.message = "";
      state.error = "";
      await loadFloor();
      render();
      return;
    }
    if (button.dataset.dept) {
      state.department = button.dataset.dept;
      render();
      return;
    }
    if (button.dataset.action) {
      state.error = "";
      state.employee = await api("/api/kiosk/punch", {
        method: "POST",
        body: JSON.stringify({
          pin: state.pin || undefined,
          action: button.dataset.action,
          department: state.department,
        }),
      });
      state.message = `${labels[button.dataset.action]} recorded.`;
      render();
      return;
    }
    if (button.hasAttribute("data-logout")) {
      await api("/api/manager/logout", { method: "POST", body: "{}" });
      state.view = "kiosk";
      state.pin = "";
      await loadFloor();
      render();
      return;
    }
    if (button.dataset.tab) {
      state.tab = button.dataset.tab;
      state.error = "";
      state.message = "";
      await loadManager();
      if (state.tab === "cards" && !state.timecard && state.employees[0]) {
        await loadTimecard(state.employees[0].id);
      }
      render();
      return;
    }
    if (button.dataset.openCard) {
      state.tab = "cards";
      await loadManager();
      await loadTimecard(Number(button.dataset.openCard));
      render();
      return;
    }
    if (button.dataset.loadCard !== undefined) {
      const id = Number(document.querySelector("[data-card-employee]")?.value);
      await loadTimecard(id);
      render();
      return;
    }
    if (button.dataset.addPunch !== undefined) {
      openPunchDialog(null);
      return;
    }
    if (button.dataset.editPunch) {
      const punch = state.timecard.punches.find((item) => String(item.id) === button.dataset.editPunch);
      openPunchDialog(punch);
      return;
    }
    if (button.dataset.voidPunch) {
      const reason = prompt("Reason for voiding this punch?");
      if (!reason) return;
      await api(`/api/manager/punches/${button.dataset.voidPunch}`, {
        method: "DELETE",
        body: JSON.stringify({ reason }),
      });
      state.message = "Punch voided and logged.";
      await loadTimecard(state.timecard.employee.id);
      render();
      return;
    }
    if (button.dataset.payMode) {
      state.payMode = button.dataset.payMode;
      state.payroll = await api(`/api/manager/payroll?period=${state.payMode}`);
      render();
      return;
    }
    if (button.dataset.saveNotes !== undefined) {
      for (const row of state.payroll.rows) {
        const pto = document.querySelector(`[data-pto="${row.id}"]`)?.value;
        const notes = document.querySelector(`[data-notes="${row.id}"]`)?.value;
        await api("/api/manager/payroll/notes", {
          method: "POST",
          body: JSON.stringify({
            employeeId: row.id,
            periodStart: state.payroll.period.start,
            pto,
            notes,
          }),
        });
      }
      state.message = "PTO and notes saved.";
      state.payroll = await api(`/api/manager/payroll?period=${state.payMode}`);
      render();
      return;
    }
    if (button.dataset.editEmployee) {
      const person = state.employees.find((item) => String(item.id) === button.dataset.editEmployee);
      const form = document.querySelector("[data-add-employee]");
      if (person && form) {
        form.id.value = person.id;
        form.name.value = person.name;
        form.department.value = person.department;
        form.pin.required = false;
        form.pin.placeholder = "Leave blank to keep PIN";
        form.hourlyRate.value = person.hourly_rate ?? "";
        form.querySelector("button[type=submit]").textContent = "Save employee";
      }
      return;
    }
    if (button.dataset.toggleEmployee) {
      await api(`/api/manager/employees/${button.dataset.toggleEmployee}`, {
        method: "PATCH",
        body: JSON.stringify({ active: button.dataset.active === "1" }),
      });
      await loadManager();
      render();
      return;
    }
    if (button.dataset.clearDemo !== undefined) {
      if (!confirm("Clear sample employees and punches? Real employees you added will stay.")) return;
      await api("/api/manager/demo/clear", { method: "POST", body: "{}" });
      state.message = "Demo data cleared.";
      state.hint = await api("/api/demo-hint");
      await loadManager();
      render();
      return;
    }
    if (button.dataset.restoreDemo !== undefined) {
      await api("/api/manager/demo/restore", { method: "POST", body: "{}" });
      state.message = "Demo data restored.";
      state.hint = await api("/api/demo-hint");
      await loadManager();
      render();
    }
  } catch (error) {
    state.error = error.message;
    render();
  }
});

app.addEventListener("submit", async (event) => {
  const form = event.target;
  if (form.matches("[data-add-employee]")) {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const payload = {
        name: data.get("name"),
        department: data.get("department"),
        pin: data.get("pin"),
        hourlyRate: data.get("hourlyRate"),
      };
      if (data.get("id")) {
        if (!payload.pin) delete payload.pin;
        await api(`/api/manager/employees/${data.get("id")}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        state.message = "Employee updated.";
      } else {
        await api("/api/manager/employees", { method: "POST", body: JSON.stringify(payload) });
        state.message = "Employee added.";
      }
      await loadManager();
    } catch (error) {
      state.error = error.message;
    }
    render();
    return;
  }
  if (form.matches("[data-settings]")) {
    event.preventDefault();
    const data = new FormData(form);
    try {
      await api("/api/manager/settings", {
        method: "PATCH",
        body: JSON.stringify({
          managerName: data.get("managerName"),
          payPeriod: data.get("payPeriod"),
          payAnchor: data.get("payAnchor"),
          currentPin: data.get("currentPin"),
          managerPin: data.get("managerPin"),
        }),
      });
      state.message = "Settings saved.";
      await loadManager();
    } catch (error) {
      state.error = error.message;
    }
    render();
    return;
  }
  if (form.matches("[data-punch-form]")) {
    const submitter = event.submitter;
    if (!submitter || submitter.value === "cancel") return;
    event.preventDefault();
    const data = new FormData(form);
    const payload = {
      employeeId: state.timecard.employee.id,
      punchType: data.get("punchType"),
      punchedAt: data.get("punchedAt"),
      department: data.get("department"),
      reason: data.get("reason"),
    };
    try {
      if (data.get("punchId")) {
        await api(`/api/manager/punches/${data.get("punchId")}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await api("/api/manager/punches", { method: "POST", body: JSON.stringify(payload) });
      }
      document.querySelector("#punch-dialog")?.close();
      state.message = "Timecard updated and logged.";
      await loadTimecard(state.timecard.employee.id);
    } catch (error) {
      state.error = error.message;
    }
    render();
  }
});

async function loadTimecard(employeeId) {
  const from = document.querySelector("[data-card-from]")?.value || state.clock?.weekStart;
  const to = state.clock?.today;
  state.timecard = await api(`/api/manager/timecard?employeeId=${employeeId}&from=${from}&to=${to}`);
}

function openPunchDialog(punch) {
  const dialog = document.querySelector("#punch-dialog");
  const form = dialog.querySelector("form");
  form.punchId.value = punch ? punch.id : "";
  form.punchType.value = punch ? punch.punch_type : "clock_out";
  form.punchedAt.value = punch ? localValue(punch.punched_at) : localValue(new Date());
  form.department.value = punch?.department || state.timecard.employee.department;
  form.reason.value = "";
  dialog.querySelector("[data-dialog-title]").textContent = punch ? "Edit punch" : "Add punch";
  dialog.showModal();
}

async function boot() {
  await refreshClock();
  state.hint = await api("/api/demo-hint");
  await loadFloor();
  render();
  setInterval(async () => {
    try {
      await refreshClock();
      if (state.view === "kiosk") {
        await loadFloor();
        render();
      } else if (state.view === "manager" && (state.tab === "floor" || state.tab === "ot" || state.tab === "alerts")) {
        state.dashboard = await api("/api/manager/dashboard");
        render();
      } else if (state.view === "employee" && state.pin) {
        state.employee = await api("/api/kiosk/lookup", {
          method: "POST",
          body: JSON.stringify({ pin: state.pin }),
        });
        render();
      }
    } catch {
      // Keep the last good screen if a refresh fails.
    }
  }, 15000);
}

document.addEventListener("keydown", async (event) => {
  if (state.view !== "kiosk" && state.view !== "manager-login") return;
  if (event.key >= "0" && event.key <= "9") {
    if (state.pin.length < 4) state.pin += event.key;
    state.error = "";
    render();
    return;
  }
  if (event.key === "Backspace") {
    state.pin = state.pin.slice(0, -1);
    render();
    return;
  }
  if (event.key === "Escape") {
    state.pin = "";
    state.error = "";
    render();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    await submitPin();
  }
});

boot().catch((error) => {
  app.innerHTML = `<div class="shell"><p class="error">${esc(error.message)}</p></div>`;
});
