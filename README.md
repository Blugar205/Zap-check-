> **This repo holds two separate apps.**
>
> - **`/` (root)** — *Reputable*, the work-reputation prototype documented below.
> - **[`/dashboard`](./dashboard)** — the **multi-system operations dashboard**: ERP over
>   typed REST calls, every other system over MCP for plain-language queries. Runs on
>   seeded demo data with zero credentials. See [`dashboard/README.md`](./dashboard/README.md).

---

# Reputable

**Work reputation you can trust.**

Reputable is a professional reputation network where **employers and employees review
each other transparently**. Every review comes with the **right to respond** and the
**right to challenge** — real accountability on both sides of the table.

This repository is a polished, clickable **prototype**: a real React + TypeScript
codebase with realistic seeded data, so every flow works end-to-end with no backend.

---

## What you can do in the demo

- **Browse the marketing site** at `/` — the public-facing website.
- **Enter the app** as one of two demo personas (switch anytime from the top-right avatar menu):
  - **Steel City Tap Company** — a business account
  - **Marcus Reyes** — a professional (auto body sander) account
- **Discover** professionals and businesses — search by trade, skill, or city (try "sander").
- **View profiles** with a reputation score, category breakdown, skills/roles, and work history.
- **Write a review** — employers rate reliability, quality, attitude, communication, teamwork;
  professionals rate management, environment, compensation, culture, growth.
- **Respond** publicly to any review about you.
- **Challenge (dispute)** a review you believe is inaccurate or unfair — and, as the author,
  **respond & resolve** that dispute. The full challenge flow is visible on Tyler Brooks'
  profile as a worked example.

All new reviews, responses, and disputes persist in your browser (`localStorage`).
Use **Sign out → re-enter** or clear site data to reset, or the demo resets to seed data
on demand via the store's `resetDemo()`.

---

## Tech

- **React 18** + **TypeScript**
- **Vite** (dev server & build)
- **Tailwind CSS** (design system: trustworthy light greens on white)
- **React Router** (client-side routing)
- No backend — data is seeded in `src/data/seed.ts` and managed by a React context
  store in `src/lib/store.tsx`.

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (default http://localhost:5173).

Other scripts:

```bash
npm run build      # production build to /dist
npm run preview    # preview the production build
npm run typecheck  # TypeScript check (no emit)
```

## Project structure

```
src/
  components/     UI: Navbar, ReviewCard, WriteReviewModal, Stars, Avatar, ...
  pages/          Landing (website), Home feed, Discover, ProfilePage, Reviews, Notifications
  lib/            types, ratings math, and the store (state + localStorage)
  data/           seed.ts — sample businesses, professionals, and reviews
```

## Where this goes next

The prototype is structured to grow into the real product:

- Swap the in-memory store for a real API + database (profiles, reviews, disputes).
- Add real authentication and employer/employee verification.
- Add employment-record verification to power the **Verified** badge.
- Native mobile apps sharing the same API.
