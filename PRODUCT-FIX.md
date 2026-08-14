# Product-page patch — sections/main-product.liquid (theme 168360280372)

Status: **prepared and verified**, not yet written to the theme (a 52KB theme-file write is not
reliably doable from this environment). Apply the two edits below in the Shopify code editor, or
tell me to push and I will attempt the API write.

Verification done here:
- Pulled the actual `sections/main-product.liquid` from theme 168360280372 (the "FIX 2026-08-13
  rogue buttons + coroplast upload" draft, UNPUBLISHED).
- Applied the two edits and diffed against the original: **only the two intended hunks change**,
  nothing else.
- Confirmed the test product `yard-sign-24x18-coroplast-full-color-digital` has
  `productType = "Coroplast Sign"` and `templateSuffix = ""` (default template), so the new
  data-driven condition fires exactly where the variant selectors live.

## Where to apply
Online Store → Themes → "FIX 2026-08-13 rogue buttons + coroplast upload" → ⋯ → Edit code →
`sections/main-product.liquid`.

## Edit 1 — Bug 2 (coroplast upload), around line 526
Find:
```liquid
{% if template.name == 'product' and template.suffix == 'without-zepto-customiz' %}
```
Replace with:
```liquid
{%- assign cps_show_upload = false -%}
{%- if product.type == 'Coroplast Sign' -%}{%- assign cps_show_upload = true -%}{%- endif -%}
{%- if template.name == 'product' and template.suffix == 'without-zepto-customiz' -%}{%- assign cps_show_upload = true -%}{%- endif -%}
{% if cps_show_upload %}
```

## Edit 2 — Bug 1 (rogue buttons), around lines 593–603
Wrap the two button blocks in a Liquid comment. Find:
```liquid
  <div class="download-img">
      <button id="download-canvas">
  DOWNLOAD CARD
</button>
     </div>

                     <div class="clsAddd-crt">
      <button id="download-canvas-cart">
  Add To Cart
</button>
                    </div>
```
Wrap it:
```liquid
  {%- comment -%} CPS patch 2026-08-13: removed rogue business-card designer buttons that
     rendered on EVERY product page (they belong to assets/card-pdf.js and were never gated).
     Reversible: delete this comment wrapper to restore.
  <div class="download-img">
      <button id="download-canvas">
  DOWNLOAD CARD
</button>
     </div>

                     <div class="clsAddd-crt">
      <button id="download-canvas-cart">
  Add To Cart
</button>
                    </div>
  {%- endcomment -%}
```

## Coverage caveat on Edit 2 (worth confirming)
The rule keys on `product.type == 'Coroplast Sign'`. In the current catalog **only the test
product carries that exact productType** — a store-wide search for `product_type:'Coroplast Sign'`
returned a single product, while the "Corrugated Plastic Signs – Large" collection has 79. So the
79-product collection is grouped by something other than this productType (likely tags or a
different type string). Consequences:
- The upload will render on the default template for products typed exactly `Coroplast Sign`
  (the test product works).
- Products still on the `without-zepto-customiz` / `corrugated-plastic-signs` suffix keep the
  upload via the suffix branch (preserved).
- Any other coroplast product on the DEFAULT template that is NOT typed `Coroplast Sign` will
  not get the upload. If you want every coroplast size to inherit it automatically, set their
  productType to `Coroplast Sign` (or tell me the actual grouping rule and I will key on that).

## Dead code note (from your instructions)
`snippets/product-form.liquid` is not rendered, but it hard-codes quantity 100 (`value="100"`,
`min="100"`, `if (qty < 100) qty = 100`). Harmless today; a landmine if ever wired in. Say the
word and I will neutralize it (100 → 1) or leave it.

## Verify after applying (from your checklist)
Load `/products/yard-sign-24x18-coroplast-full-color-digital` and confirm:
1. Three selectors render — Quantity, Sides, H-Stakes.
2. `#download-canvas` and `#download-canvas-cart` are gone.
3. `input#addToCart` (type=submit) is the only Add to Cart.
4. `input[name="properties[File Upload]"]` present and inside `form.product_form`.
5. Quantity input value 1, min 1.
6. A non-coroplast product page still renders normally.
