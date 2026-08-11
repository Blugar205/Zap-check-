# Open Questions

## RESOLVED by Brad on 2026-08-11 (now live in the preview theme)
- Turnaround: 1-2 weeks standard on all products.
- Rush: same-day, 11am cutoff; 40% surcharge or $125 minimum, whichever is greater; only when it bumps other customers.
- Pricing: quote only (no published prices).
- Minimum order: $125.
- Hours: Mon-Fri 8am-5pm (Saturday not specified — see #A below).
- Install: yes, via a preferred/vetted contract crew.
- Shipping: ships + local pickup; local delivery $40.
- Socials: Facebook https://www.facebook.com/ClassicPrintingandSigns , Instagram https://www.instagram.com/classicprintingsign/ , Google Business Profile (search link).
- Founded: 1996.
- Title tag: approved.
- Sister companies: mentioned on homepage with links to steelcitytap.com and prestoembroidery.com.

## STILL OPEN (small; the preview works without these, but they make it stronger)
- **#A Saturday hours** — are you open Saturdays? Schema currently says Mon-Fri 8-5. If you're open Saturday, tell me the hours and I'll add them.
- **#B Homepage title + meta** — these live in Online Store → Preferences (store-level), so I did not set them in the preview. Paste-ready values are in CHANGES.md. Set them when you're ready to go live.
- **#C Logo image** — upload/select a logo in the "CPS Structured Data" section so schema carries a `logo`/`image`. Also optional: a homepage OG/social-share image.
- **#D Google Business Profile URL** — you gave a Google search link; if you have the direct Google Business Profile / Maps URL it's a stronger `sameAs`. Optional.
- **#E Map pin** — confirm the geo coordinates (default 33.5207, -86.8125). Editable in the CPS Structured Data section.
- **#F Footer social icons** — the theme footer still shows Shopify demo links. Fix in Theme settings → Social media (I left settings_data untouched to keep the push low-risk). The schema already uses your real URLs.
- **#G Collection URLs** — service links point to /collections/vehicle-wraps, /screen-printing, /banners, /yard-signs, /large-format-printing, /signage. If any of those collection handles differ on your store, tell me and I'll correct the links.
- **#H In-house vs outsourced** — if you want the "in-house capabilities" spelled out precisely (which processes are in-house vs jobbed out), send the breakdown and I'll add it.

---

## Original list (for reference)

These drive the "stated-facts" block, the FAQ answers, and the JSON-LD. Everywhere one of these appears in the draft copy it is marked `[NEEDS #x]`. I left them as blanks, not guesses. Fill in what you can; anything you leave blank, I either omit or phrase without a number.

## Hours & contact
1. **Business hours** (per day). Schema `openingHoursSpecification` and the FAQ need exact open/close times. Example format: Mon–Fri 8:00–17:00, Sat closed, Sun closed.
2. **Best "get a quote" path** — the theme currently points buttons at `mailto:info@classicprintingandsigns.com`. Is that the right quote email? Is there a quote form URL you'd rather send people to? Should the phone (205) 326-6540 be the primary CTA?

## Turnaround (your single biggest AI-citation asset — models love concrete numbers)
3. **Typical turnaround, standard**, for each of: vehicle wraps, banners, yard signs / coroplast, business cards, screen-printed apparel, channel-letter / LED signage, roll labels. Even ranges are fine ("banners: 2–3 business days").
4. **Do you offer rush / same-day?** On which products, and what's the rush window (e.g. "same-day on yard signs ordered before 10am")?

## Pricing (only what you're comfortable publishing)
5. **Starting prices or typical ranges** you'll state publicly, for at least: vehicle wraps ("wraps start at $___" or "$___–$___"), banners (per sq ft or per common size), yard signs (each / by quantity), business cards. A single "starting at" number per item is enough and hugely helps ranking + AI answers. If you don't publish prices, say so and I'll write "request a quote" honestly instead.
6. **Minimum order** — any minimums (e.g. yard signs sold in packs of 5, apparel 12-piece minimum, no minimum on wraps)?

## Fulfillment
7. **Do you install signage** (channel letters, storefront, vehicle wraps)? In-house crew or subcontracted? Service radius for install?
8. **Do you ship** finished products, or pickup/local delivery only? If you ship, nationwide or regional?
9. **In-house vs. outsourced** — which of these are done in-house vs. jobbed out: large-format digital, screen printing, pad printing, UV printing, vehicle wraps, channel letters/LED, roll labels, embroidery? (Embroidery is sister company Presto — confirm it's referred out.)

## Identity / schema
10. **Real social profile URLs** for Classic Printing & Signs (Facebook, Instagram, LinkedIn, YouTube, TikTok, Google Business Profile). The theme currently has Shopify demo links (`facebook.com/shopify`) — I will NOT use those in `sameAs`. Also the Google Business Profile URL if you have it.
11. **Logo image URL** and a **storefront/hero image URL** on your CDN for OpenGraph + schema `logo`/`image`. If you point me at the files in Settings → Files I can wire them.
12. **Geo coordinates** for 924 6th Ave N. I can derive approximate lat/long, but confirm the pin is correct (roughly 33.5207, -86.8114 for downtown Birmingham — needs your confirmation before it goes in schema).
13. **Year founded** — you said "30+ years." Do you want the literal founding year stated (e.g. "since 1993")? A specific year is stronger for both search and AI than "30+ years."
14. **Legal / DBA name** for schema `legalName` if different from "Classic Printing & Signs."

## Scope confirmations
15. **Sister companies** — should Steel City Tap Co. and Presto Embroidery be linked from the homepage (e.g. a small "family of companies" line + `sameAs`/`relatedLink`), or kept off it? You mentioned them as facts but didn't ask for placement.
16. **Collections/pages to link each service to** — I'll link each service block to its collection (e.g. `/collections/vehicle-wraps`). If those collection handles differ, give me the correct URLs, otherwise I'll map to the closest existing collection and flag any I had to guess.
