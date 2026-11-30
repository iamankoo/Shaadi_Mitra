# Phase 2 questions — all resolved (owner review, 2026-11-30)

Raised by the Phase 2 PDF validation ([phase-2-pdf-report.md](phase-2-pdf-report.md)).

| # | Question | Owner decision |
|---|---|---|
| D22 (Q-P2-1) | Print option wording — Hindi copy/search depends on the PDF viewer. | Keep the label **"Print / Save as PDF"**. Description: *"Best for selectable English text. Hindi text selection and copying may vary depending on your PDF viewer."* Never promise searchable Hindi. ✅ applied (Hindi UI: equivalent translation). |
| D23 (Q-P2-2) | Renderer. | Remove the failed `foreignObject` implementation; Canvas 2D is the primary image renderer. ✅ applied. |
| D24 (Q-P2-3) | Searchable primary download (invisible text layer). | **Approved for Phase 8 prototyping.** Visual appearance must not change; Hindi + English must be searchable and selectable; test coordinates, reading order, conjuncts, matras, reph and nukta. Not promised until it passes. |
| D25 (Q-P2-4) | JPEG print copies. | Approved: high-quality JPEG copies for the print pipeline; all original PNG and WebP assets preserved; sizes and quality compared. ✅ applied (q90, 4:4:4; report §5). |
| D26 (Q-P2-5) | Untested environments. | Deferred to Phase 8 as release-validation requirements: real Android, real iPhone, real Safari, physical A4 printing (report §8). **Safety rule:** never use global keyboard injection or personal browser sessions for PDF testing — isolated browser profiles and programmatic PDF inspection only. |

---

# Phase 0 questions — all resolved

Phase 0 audit questions and the owner's decisions. **All questions are closed.** Items that the
owner did not answer individually were closed on 2026-11-30 by adopting the default proposed in
the audit (marked *default adopted*). New questions that arise later go in a new section.

## Owner decisions

| # | Decision |
|---|---|
| D1 | Remove Login / Sign Up and the light/dark theme toggle completely. |
| D2 | Keep a Hindi / English language switch. |
| D3 | Do not add Gotra, Birth Time or any other predefined fields beyond the locked list. |
| D4 | Hindi PDFs translate labels and headings; user-entered information is preserved exactly as typed. |
| D5 | Full customization = inline text editing, font size, font style, text colour, spacing, alignment, field visibility, section ordering where practical, photo positioning and resizing, template switching, and restoring the original design. |
| D6 | Preserve all four original templates as separate designs. Do not invent a Classic template. |
| D7 | Phase 2 compares browser-native printing and image-based PDF generation. Prioritize searchable/selectable Hindi and English text if its rendering quality is reliable. |
| D8 | Keep all personal data browser-local. |
| D19 | Template names: 1 Shubh Aarambh, 2 Royal Maroon, 3 Royal Dark Plain, 4 Royal Dark Traditional (Hindi names below). |
| D20 | Two PDF options: **primary "Download PDF"** with the exact filename `<username>_BIO-DATA_ARIL-Labs.pdf`; **secondary "Print / Save as PDF"**, prioritizing selectable/searchable text where Hindi rendering is reliable. Exact filenames are **not** promised for browser printing. |
| D21 | **Fully responsive, mobile-first**, from 320px phones to 1920px+ desktops, in Hindi and English: no horizontal overflow or clipped content, responsive typography/spacing/navigation, touch-friendly controls, correct template proportions, usable preview and photo editor on every device, no distorted images or overlapping components. Responsive testing is part of **every** phase, and no phase is complete until its responsive checks pass. |

### Template names (D19)

| Template | Source asset | English | Hindi |
|---|---|---|---|
| template-1 | `template 1.png` | Shubh Aarambh | शुभ आरंभ |
| template-2 | `template 2.png` | Royal Maroon | रॉयल मरून |
| template-3 | `template 3.png` | Royal Dark Plain | रॉयल डार्क सादा |
| template-4 | `template 4.png` | Royal Dark Traditional | रॉयल डार्क पारंपरिक |

---

## Resolved questions

1. **Login / Sign Up and account icon in the mockups** — removed; the header slot holds the
   Hindi / English switch (D1, D2).
2. **Light/dark theme toggle** — removed; single light theme (D1).
3. **"Features" and "Help" nav items** — *default adopted:* sections on the homepage (features
   strip + short FAQ), not separate pages.
4. **Maroon "Classic" template has no asset** — no Classic template; four original designs (D6).
5. **Hindi invocation baked into templates 1 and 4** — *default adopted:* kept as designed (D6),
   including on English biodatas.
6. **Template resolution (~128 DPI at A4)** — *default adopted:* derived copies are upscaled to
   print size with light sharpening; originals untouched. Higher-resolution or SVG artwork can
   replace them later without code changes.
7. **Aspect ratio 0.7155 vs. A4 0.7071** — *default adopted:* scale to A4 height, crop the few
   extra pixels evenly from the sides of the derived copy (border stays intact).
8. **Template names differ by language** — resolved by D19.
9. **Logo** — *default adopted:* cropped from the splash PNGs.
10. **Hero couple photo** — *default adopted:* cropped from the homepage PNGs. Commercial usage
    rights of this owner-supplied image remain the owner's responsibility.
11. **Decorative elements** — *default adopted:* dividers rebuilt in CSS/SVG; other ornaments
    cropped from the mockups.
12. **Mockup fonts** — *default adopted:* closest open-licence fonts listed in `techstack.md`.
13. **Customization scope** — D5. User-added custom fields are not in scope.
14. **Hindi PDF content** — D4.
15. **Extra biodata fields** — none (D3).
16. **Gender options** — *default adopted:* Male / Female.
17. **Production domain** — *default adopted:* Cloudflare-provided `*.workers.dev` URL until the
    owner supplies a custom domain (needed only in Phase 10).
18. **ARIL Labs credit on the PDF** — *default adopted:* none on the PDF; credit in the filename
    and the site footer.
19. **Names for the two navy templates** — D19.
20. **Filename vs. browser printing** — D20.
