import { Link } from 'react-router-dom'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="container-app grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo to="/home" />
          <p className="mt-3 max-w-xs text-sm text-ink-muted">
            A transparent, two-way reputation network for the working world. Accountability that
            respects both sides.
          </p>
        </div>
        <FooterCol
          title="Product"
          links={[
            ['For Businesses', '/#employers'],
            ['For Professionals', '/#employees'],
            ['How it works', '/#how'],
            ['Discover', '/discover'],
          ]}
        />
        <FooterCol
          title="Trust & Fairness"
          links={[
            ['Review guidelines', '/#trust'],
            ['The right to respond', '/#trust'],
            ['Dispute process', '/#trust'],
            ['Verification', '/#trust'],
          ]}
        />
        <FooterCol
          title="Company"
          links={[
            ['About', '/#'],
            ['Careers', '/#'],
            ['Privacy', '/#'],
            ['Terms', '/#'],
          ]}
        />
      </div>
      <div className="border-t border-slate-100">
        <div className="container-app flex flex-col items-center justify-between gap-2 py-5 text-xs text-ink-faint sm:flex-row">
          <p>© {2026} Reputable. A prototype concept.</p>
          <p>Built for accountability — on both sides of the table.</p>
        </div>
      </div>
    </footer>
  )
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h4 className="text-sm font-bold text-ink">{title}</h4>
      <ul className="mt-3 space-y-2">
        {links.map(([label, to]) => (
          <li key={label}>
            <Link to={to} className="text-sm text-ink-muted hover:text-brand-700">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
