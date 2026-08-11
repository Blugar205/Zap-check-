# Open Questions — facts I need and will NOT invent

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
