create table if not exists settings (
  key text primary key,
  value text not null
);

create table if not exists employees (
  id integer generated always as identity primary key,
  name text not null,
  department text not null,
  pin_hash text not null,
  pin_lookup text not null,
  hourly_rate numeric(8, 2),
  active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists employees_active_pin_lookup
  on employees (pin_lookup)
  where active;

create table if not exists punches (
  id integer generated always as identity primary key,
  employee_id integer not null references employees (id),
  punch_type text not null,
  punched_at timestamptz not null,
  department text,
  note text,
  source text not null default 'kiosk',
  voided boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint punches_type_check check (
    punch_type in ('clock_in', 'clock_out', 'break_start', 'break_end')
  )
);

create index if not exists punches_employee_time
  on punches (employee_id, punched_at);

create table if not exists audit_log (
  id integer generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor text not null,
  employee_id integer references employees (id),
  punch_id integer,
  action text not null,
  reason text not null,
  before_json text,
  after_json text,
  is_demo boolean not null default false
);

create table if not exists pay_notes (
  employee_id integer not null references employees (id),
  period_start date not null,
  pto_hours numeric(6, 2) not null default 0,
  notes text not null default '',
  primary key (employee_id, period_start)
);

create table if not exists sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
