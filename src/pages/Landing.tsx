import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { Footer } from '../components/Footer'
import { Stars } from '../components/Stars'

function MarketingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/85 backdrop-blur">
      <div className="container-app flex h-16 items-center justify-between">
        <Logo to="/" />
        <nav className="hidden items-center gap-7 md:flex">
          <a href="#how" className="text-sm font-medium text-ink-soft hover:text-brand-700">How it works</a>
          <a href="#employers" className="text-sm font-medium text-ink-soft hover:text-brand-700">For business</a>
          <a href="#employees" className="text-sm font-medium text-ink-soft hover:text-brand-700">For professionals</a>
          <a href="#trust" className="text-sm font-medium text-ink-soft hover:text-brand-700">Trust &amp; fairness</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/home" className="btn-ghost btn-sm hidden sm:inline-flex">Sign in</Link>
          <Link to="/home" className="btn-primary btn-sm">Enter the demo</Link>
        </div>
      </div>
    </header>
  )
}

function Stat({ n, label }: { n: string; label: string }) {
  return (
    <div>
      <p className="text-3xl font-extrabold text-ink">{n}</p>
      <p className="text-sm text-ink-muted">{label}</p>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      <MarketingNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 via-white to-white" />
        <div
          className="absolute -right-40 -top-40 -z-10 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl"
          aria-hidden
        />
        <div className="container-app grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fade-in">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              Reputation that works both ways
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Work reputation
              <br />
              you can <span className="text-brand-600">trust</span>.
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">
              Reputable is the professional network where employers and employees review each other
              — openly, and on the record. Every review comes with the right to respond and the
              right to challenge. Real accountability, on both sides of the table.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/home" className="btn-primary">
                Explore the network
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <a href="#how" className="btn-secondary">See how it works</a>
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-6">
              <Stat n="2-way" label="Reviews & ratings" />
              <Stat n="100%" label="Right to respond" />
              <Stat n="0" label="Silent reviews" />
            </div>
          </div>

          {/* Hero visual: stacked review cards */}
          <div className="relative min-h-[440px] animate-fade-in">
            <div className="card rotate-[-2deg] p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#15803d] font-bold text-white">SC</span>
                  <div>
                    <p className="text-sm font-bold text-ink">Steel City Tap Co.</p>
                    <p className="text-xs text-ink-muted">reviewed Denise Okafor</p>
                  </div>
                </div>
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">Verified</span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Stars value={4.8} />
                <span className="text-sm font-bold">4.8</span>
              </div>
              <p className="mt-2 text-sm font-bold text-ink">Every shop owner wishes they had a Denise</p>
              <p className="mt-1 text-sm text-ink-soft">
                Registration is dead-on, keeps the press area spotless, and mentors the new printers…
              </p>
            </div>

            <div className="card absolute bottom-2 left-2 w-64 rotate-[3deg] p-4 shadow-cardhover sm:left-0">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#0369a1] text-sm font-bold text-white">MR</span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-ink">Marcus Reyes</p>
                  <p className="truncate text-[11px] text-ink-muted">reviewed his employer</p>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <Stars value={3.2} size={13} />
                <span className="text-xs font-bold">3.2</span>
              </div>
              <p className="mt-1 text-xs font-semibold text-ink">“Great crew, tough conditions”</p>
              <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                Employer responded
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Logo bar / trust framing */}
      <section className="border-y border-slate-100 bg-surface-muted py-6">
        <div className="container-app flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-center text-sm font-semibold text-ink-faint">
          <span>Printing &amp; Signage</span>
          <span className="text-brand-300">•</span>
          <span>Skilled Trades</span>
          <span className="text-brand-300">•</span>
          <span>Automotive</span>
          <span className="text-brand-300">•</span>
          <span>Construction</span>
          <span className="text-brand-300">•</span>
          <span>Remote &amp; Digital</span>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="container-app py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="section-eyebrow">How it works</p>
          <h2 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
            A track record that follows the work — fairly
          </h2>
          <p className="mt-3 text-ink-soft">
            Reputable turns word-of-mouth into a portable, verifiable reputation. Nobody gets rated
            in the dark.
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Review the working relationship',
              body: 'Employers rate reliability, quality, attitude, communication, and teamwork. Professionals rate management, environment, pay, culture, and growth.',
            },
            {
              step: '02',
              title: 'The other side responds',
              body: 'Every review notifies its subject, who can reply publicly — or formally challenge it if it’s inaccurate, incomplete, or unfair.',
            },
            {
              step: '03',
              title: 'The record builds trust',
              body: 'Verified, responded-to, and resolved reviews form a reputation future employers and great candidates can actually rely on.',
            },
          ].map((c) => (
            <div key={c.step} className="card p-6">
              <span className="text-sm font-extrabold text-brand-500">{c.step}</span>
              <h3 className="mt-2 text-lg font-bold text-ink">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{c.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* For employers */}
      <section id="employers" className="bg-surface-muted py-20">
        <div className="container-app grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="section-eyebrow">For business owners</p>
            <h2 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
              Hire on proof, not on a hunch
            </h2>
            <p className="mt-4 text-ink-soft">
              Looking for a sander, a printer, a carpenter? See real, accountable track records
              before you ever pick up the phone — and build your own reputation as an employer great
              people want to work for.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                'Search verified professionals by trade, rating, and location',
                'Leave structured reviews that mean something',
                'Respond to employee feedback and show you listen',
                'Attract better candidates with a strong employer rating',
              ].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <CheckDot />
                  <span className="text-ink-soft">{t}</span>
                </li>
              ))}
            </ul>
            <Link to="/discover" className="btn-primary mt-8">Find talent</Link>
          </div>
          <FeatureGlass
            title="Discover"
            rows={[
              ['Marcus Reyes', 'Auto Body Sander', '4.9'],
              ['Aisha Nkemdirim', 'Sign Fabricator', '4.7'],
              ['Jordan Hale', 'Finish Carpenter', '4.8'],
            ]}
          />
        </div>
      </section>

      {/* For employees */}
      <section id="employees" className="py-20">
        <div className="container-app grid items-center gap-12 lg:grid-cols-2">
          <FeatureGlass
            title="Your reputation"
            rows={[
              ['Reliability', '', '5.0'],
              ['Work Quality', '', '4.9'],
              ['Attitude', '', '4.7'],
            ]}
          />
          <div className="order-first lg:order-last">
            <p className="section-eyebrow">For professionals</p>
            <h2 className="mt-2 text-3xl font-extrabold text-ink sm:text-4xl">
              Your good work, finally portable
            </h2>
            <p className="mt-4 text-ink-soft">
              When you show up, do great work, and carry a good attitude — that should follow you.
              On Reputable it does. And if a review isn’t fair, you have the power to respond and to
              challenge it.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                'Carry verified reviews from every employer',
                'Get discovered by businesses actively hiring',
                'Respond publicly to any review of you',
                'Challenge inaccurate or unfair reviews on the record',
              ].map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <CheckDot />
                  <span className="text-ink-soft">{t}</span>
                </li>
              ))}
            </ul>
            <Link to="/profile/emp_marcus" className="btn-primary mt-8">See a professional profile</Link>
          </div>
        </div>
      </section>

      {/* Trust & fairness */}
      <section id="trust" className="bg-brand-600 py-20 text-white">
        <div className="container-app">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-100">Trust &amp; fairness</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              No one gets the last word alone
            </h2>
            <p className="mt-3 text-brand-50">
              The reason review sites fail is that one side holds all the power. Reputable is built
              so both sides are accountable — and both sides can be heard.
            </p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              ['Right to respond', 'Every review notifies its subject, who can post a public reply that lives right alongside it.'],
              ['Right to challenge', 'Believe a review is inaccurate or unfair? Formally dispute it. It’s flagged and held until both sides weigh in.'],
              ['Verification', 'Reviews backed by an employment record or mutual acknowledgment earn a Verified badge that carries more weight.'],
            ].map(([t, b]) => (
              <div key={t} className="rounded-2xl bg-white/10 p-6 ring-1 ring-white/15 backdrop-blur">
                <h3 className="text-lg font-bold">{t}</h3>
                <p className="mt-2 text-sm text-brand-50">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-app py-20">
        <div className="card relative overflow-hidden bg-gradient-to-br from-white to-brand-50 p-10 text-center sm:p-14">
          <h2 className="text-3xl font-extrabold text-ink sm:text-4xl">
            Ready to see your reputation?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-ink-soft">
            Step into the demo as a business owner or a professional and explore both sides of the
            network — profiles, reviews, responses, and the full challenge flow.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/home" className="btn-primary">Enter as Steel City Tap Co.</Link>
            <Link to="/profile/emp_marcus" className="btn-secondary">Browse a professional</Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}

function CheckDot() {
  return (
    <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

function FeatureGlass({ title, rows }: { title: string; rows: [string, string, string][] }) {
  return (
    <div className="card overflow-hidden p-6">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-ink">{title}</p>
        <span className="text-xs font-semibold text-brand-600">Reputable</span>
      </div>
      <div className="mt-4 space-y-3">
        {rows.map(([a, b, score]) => (
          <div key={a} className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-ink">{a}</p>
              {b && <p className="text-xs text-ink-muted">{b}</p>}
            </div>
            <div className="flex items-center gap-2">
              <Stars value={parseFloat(score)} size={14} />
              <span className="text-sm font-bold text-ink">{score}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
