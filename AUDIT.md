# Classic Printing & Signs — Homepage Audit (Phase 1)

Date: 2026-08-11
Store: Classic Printing & Signs — www.classicprintingandsigns.com
Auditor channel: Shopify Admin API (authenticated via connected MCP). Shopify CLI is NOT available in this environment.

> STATUS: PARTIAL. Several Phase 1 items require loading the *live* rendered page or external sites. Outbound web access to non-allowlisted domains is blocked by this environment's network egress proxy, so those items could not be completed here. They are marked **BLOCKED — needs live fetch** below. Everything sourced from the theme code was read directly and is verified.

---

## 0. Environment reality (read this first)

Three things do not match the task's assumptions:

1. **The attached GitHub repo is the wrong project.** `Blugar205/Zap-check-` contains a Vite/React/TypeScript app called "Reputable" (an employer/employee review prototype). It has zero Shopify/Liquid files. There is no theme here to `shopify theme pull` into. The theme lives only on the Shopify store.
2. **Shopify CLI is not installed** in this container, and this is a non-interactive remote session, so the CLI's browser-based OAuth login cannot run here. The task's `shopify theme pull` / `shopify theme push --unpublished` workflow cannot be executed from this environment as written.
3. **What DOES work:** the Shopify Admin API is authenticated to the correct store through a connected MCP server. I can read every theme file and, with your go-ahead, write theme files into a **new unpublished preview theme** via the Admin API's `themeFilesUpsert` — which honors your "never edit the live theme, preview first, you approve before publish" rule without needing the CLI.

Also blocked by the egress proxy: fetching the live homepage HTML, the live robots.txt, competitor homepages, Lighthouse, and Google's Rich Results Test — all require outbound access to sites that aren't allowlisted.

---

## 1. Homepage template and sections

Live theme (role MAIN): **"Copy of ADD CUSTOMER PORTAL - LOGAN"** (`gid://shopify/OnlineStoreTheme/168318959924`), based on the **Mr Parker** theme (theme store id 567). This is a **Vintage / non–Online-Store-2.0-style theme lineage**, not Dawn.

`templates/index.json` renders 11 sections in this order:

| # | Section id | Type | State |
|---|-----------|------|-------|
| 1 | pagefly-home | **pagefly-home** (PageFly app) | **ACTIVE — this is the homepage** |
| 2 | 1626985554485b7627 | slideshow | disabled |
| 3 | 16269855569eec17a5 | gallery | disabled |
| 4 | 16269856255a06b94b | featured-collection | disabled |
| 5 | 16269856419b86506c | image-with-text-overlay | disabled |
| 6 | 162698565979bc409f | shop-the-look | disabled |
| 7 | 16269856621f525c12 | featured-collection | disabled |
| 8 | 1626985682fc517952 | search-section | disabled |
| 9 | 16269856849c508ff1 | featured-collection | disabled |
| 10 | 1626985717d60f1b9e | newsletter | disabled |
| 11 | a37e88e3-… | custom-liquid (HubSpot form embed) | disabled |

### CRITICAL FINDING: the homepage is built with PageFly, not theme sections
Every native theme section on the homepage is `"disabled": true`. The only active section is `pagefly-home`, which is rendered by the **PageFly page-builder app**. That means the real homepage content you described — the H1, the "Pick a Vibe" block, the duplicate label/coroplast/banner copy — is stored in **PageFly's app data, not in theme code.** Consequences:

- It cannot be edited as Online Store 2.0 section settings, because it isn't OS 2.0 sections.
- To deliver what Phase 2 asks (answer-first copy inside OS 2.0 sections, editable in the theme editor, no apps), the homepage effectively has to be **rebuilt as native sections** and the PageFly section swapped out. That is a larger change than "edit the theme," and it will not be a pixel-for-pixel match of the current PageFly design. **This needs your decision before any building starts (see below).**
- The disabled `slideshow`/`gallery` sections still contain leftover Classic Printing copy (Wide Format Digital, Screen Printing, Vehicle Wraps, Promo, Graphic Design) — including a visible typo: `"...paper.e subheading"` in the screen-printing block. These are not shown to visitors (disabled) but confirm the placeholder-copy problem you flagged.

---

## 2. Bot-rendered homepage (title / meta / canonical / headings / JSON-LD / word count / images)

**BLOCKED — needs live fetch.** The rendered DOM a crawler sees is produced at request time (PageFly renders server-side into the page, and Shopify injects `<title>`/meta/canonical/`content_for_header`). I could not load the live URL from this environment to capture it. What I can confirm from theme code:

- `layout/theme.liquid` contains **one** `<title>` reference and a canonical link (2 references), driven by `content_for_header` + theme logic — consistent with a single self-referencing canonical, but this must be verified on the rendered page.
- **Zero JSON-LD in the theme layout.** No `application/ld+json`, no `schema.org`, no `LocalBusiness` anywhere in `theme.liquid`. Any structured data currently on the page would have to come from PageFly or an app; none ships from the theme. (Matches your "zero JSON-LD" observation.)
- **No OpenGraph and no Twitter card tags** in `theme.liquid` (`og:` and `twitter:` = 0 hits).
- Title/meta/H1 text, heading order, real body word count, image count, missing-alt and junk-filename counts: **all require the live render — deferred.**

---

## 3. Heading-level violations
**BLOCKED — needs live fetch** (headings are emitted by PageFly at render time; not in theme code).

## 4. Duplicate / placeholder copy
Partially confirmed from theme code: the disabled `slideshow` and `gallery` sections carry old marketing copy with at least one typo (`paper.e subheading`). The duplicate label/coroplast/banner blocks you described live in **PageFly** and need the live render to quote. **Deferred.**

## 5. Lighthouse (mobile) — LCP / CLS / INP / weight
**BLOCKED — needs live fetch.** Cannot run against a URL this environment can't reach.

## 6. robots.txt — AI crawler access
**`templates/robots.txt.liquid` does NOT exist in the theme.** Shopify is therefore serving its **default** robots.txt. The live file couldn't be fetched to confirm current directives, but by default Shopify does not add per-bot Allow rules for GPTBot / OAI-SearchBot / ClaudeBot / anthropic-ai / PerplexityBot / Google-Extended / Applebot-Extended. Adding an explicit `robots.txt.liquid` (Phase 4) is required to control these.

## 7. Competitor homepages
**BLOCKED — needs live fetch.** Cannot reach external sites from this environment.

---

## Additional verified theme facts (useful for Phases 3–5)

- **No `snippets/seo-schema.liquid` exists** — the Phase 3 snippet would be net-new. Good (no conflicting theme schema to dedupe against; PageFly output still needs checking on the live page).
- **Social URLs in `config/settings_data.json` are still Shopify demo defaults**, not the real business:
  - `facebook_url = https://www.facebook.com/shopify`
  - `instagram_url = https://instagram.com/shopify`
  - `youtube_url = https://www.youtube.com/user/shopify`
  - `twittername = shopify` / `undergndmedia`
  These are placeholders. The real Classic Printing & Signs social profile URLs are unknown → logged in OPEN-QUESTIONS.md. `sameAs` in the schema must not use these demo values.
- `theme.liquid` references PageFly (5×) and uses `preload` (7×) but has **no `fetchpriority`** attribute anywhere → LCP image is not prioritized.

---

## What I can and cannot deliver from here

**Can do now, via Admin API, without touching the live theme:**
- Read/audit any theme file.
- Create a new **unpublished preview theme** (copy of the live theme) and write new sections/snippets/robots into it, then hand you the preview URL for approval. Nothing publishes without you.

**Cannot do from this environment (need you or a different setup):**
- Fetch the live rendered HTML, live robots.txt, competitor sites, run Lighthouse, or run Google's Rich Results Test — all blocked by the network egress proxy.
- Use Shopify CLI (`theme pull`/`push`) — not installed, and no interactive login here.

---

## Addendum — confirmed work target (2026-08-11)

Per Brad: work in the **"Homepage cleanup draft 2026-07-24"** theme (`gid://shopify/OnlineStoreTheme/168319156532`, role UNPUBLISHED). Anything named "LOGAN" is off-limits. Verified:
- This draft's `templates/index.json` is nearly identical to the live theme's — the homepage is **still PageFly** (`pagefly-home` active, all native sections disabled). The "cleanup" had not yet touched the homepage template. This draft is the canvas for the native rebuild.
- Safety: the Admin API blocks theme-file writes to the live/MAIN theme and only permits them on unpublished themes. It is not technically possible for me to edit the live site from here. Nothing publishes without Brad.
