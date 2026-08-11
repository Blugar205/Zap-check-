# CHANGES — Classic Printing & Signs homepage overhaul

All changes were written to the **unpublished** draft theme "Homepage cleanup draft 2026-07-24"
(`OnlineStoreTheme/168319156532`) via the Shopify Admin API. The live theme was never touched
(the API blocks writes to the published theme). Every file was verified by comparing the
Shopify-returned MD5 checksum to the local file — all 10 match.

## Preview (open on your phone)
- Storefront preview: **https://www.classicprintingandsigns.com/?preview_theme_id=168319156532**
- Theme editor: https://classic-printing-signs.myshopify.com/admin/themes/168319156532/editor

Nothing is published. You approve before anything goes live.

---

## Before / After

### Title tag
- **Before:** `Custom Commercial Printing Company - Classic Printing & Signs`
- **After (recommended):** `Commercial Printing & Signs in Birmingham AL | Classic`
- **Note:** the homepage `<title>` and meta description are set in **Online Store → Preferences**
  (store-level SEO), not in theme code, so I did not change them in the preview (that setting is
  global and would affect the live homepage immediately). Set them there at go-live. Everything
  else below IS in the preview.

### Meta description
- **Before:** (theme output from the old homepage title; no curated description)
- **After (recommended, set in Preferences):**
  `Classic Printing & Signs makes vehicle wraps, banners, yard signs, and channel letters in Birmingham, AL. Family-run since 1996. Call (205) 326-6540.`

### H1
- **Before:** `Custom Commercial Printing for any project` (rendered by PageFly)
- **After:** `Commercial Printing and Custom Signs in Birmingham, AL` (one H1, native section)

### Heading structure
- **Before:** PageFly-driven; "Pick a Vibe" and unrelated blocks; duplicate placeholder copy.
- **After (document order):**
  - H1 Commercial Printing and Custom Signs in Birmingham, AL
  - H2 Our Printing and Sign Services
    - H3 Custom Vehicle Wraps and Vehicle Graphics
    - H3 Large Format Digital Printing
    - H3 Screen Printing
    - H3 Banners
    - H3 Yard Signs and Coroplast Signs
    - H3 LED and Channel-Letter Signage
    - H3 Pad Printing and UV Printing
    - H3 Roll Labels, Business Cards, Promo, and Graphic Design
  - H2 Serving Birmingham and Surrounding Areas
  - H2 The Facts
  - H2 Frequently Asked Questions
    - H3 x8 (the FAQ questions, each a literal question)
  - H2 Our Family of Companies
  - One H1 only. No heading used purely for visual size.

---

## Files added/changed in the draft theme (all checksum-verified)

| File | Change | Why |
|---|---|---|
| `templates/index.json` | Replaced PageFly homepage with 7 native OS 2.0 sections | Removes app dependency; puts content in editable sections; clean crawlable HTML |
| `sections/cps-hero.liquid` | New | Single H1 + 50-word answer-first opening paragraph + CTAs |
| `sections/cps-services.liquid` | New (blocks per service) | Unique 2-4 sentence service blocks, each H3, descriptive internal links; emits Service JSON-LD matching the visible services |
| `sections/cps-service-area.liquid` | New | Cities in body text + real `<address>` with NAP |
| `sections/cps-facts.liquid` | New (fact blocks) | Stated facts as a real `<table>` (turnaround, rush, minimum, install, shipping) |
| `sections/cps-faq.liquid` | New (Q&A blocks) | 8 FAQs, each H3; emits FAQPage JSON-LD built from the SAME blocks (guaranteed match) |
| `sections/cps-family.liquid` | New | Steel City Tap + Presto Embroidery with outbound links |
| `sections/cps-schema.liquid` | New | LocalBusiness + Organization + WebSite JSON-LD; business facts editable as section settings |
| `snippets/structured-data.liquid` | Edited | Removed the theme's basic homepage Organization block (deduped against the new richer schema); product/article schema untouched |
| `templates/robots.txt.liquid` | New | Explicitly allows GPTBot, OAI-SearchBot, ClaudeBot, anthropic-ai, Claude-Web, PerplexityBot, Perplexity-User, Google-Extended, Applebot, Applebot-Extended, Bingbot; keeps Shopify defaults |

**Not changed:** `layout/theme.liquid` (byte-for-byte identical to original), the header, footer, nav,
all other templates, and PageFly on other pages. Only the homepage template changed.

## Structured data on the new homepage
- **LocalBusiness** (`@type` ProfessionalService + Store) with @id, address, geo, telephone,
  priceRange, openingHours (Mon-Fri 08:00-17:00), areaServed (all 10 cities + Alabama), sameAs
  (real Facebook/Instagram/Google), foundingDate 1996, parentOrganization link.
- **Organization** (@id, sameAs) and **WebSite** (SearchAction).
- **Service** entities for the top 5 services, provider @id-linked to the LocalBusiness.
- **FAQPage** matching the on-page FAQ question-for-question.
- Deduped: the theme's old homepage Organization was removed so schema is not stacked.

## Known follow-ups (see OPEN-QUESTIONS.md)
- Set homepage title + meta in Online Store → Preferences.
- Footer social icons still show Shopify demo links (theme setting, not touched to stay low-risk);
  fix in Theme settings → Social media. Schema sameAs already uses the real URLs.
- Add a Logo image in the "CPS Structured Data" section (for schema logo/image) and a homepage
  OG image if wanted.
- Confirm the map pin (geo lat/long) and whether you are open Saturdays.
- Run Lighthouse + Google Rich Results Test (this environment cannot reach the live URL).
