# NeuroKare

An appointment-request and consent intake for pole and aerial athletes, preserving Khylan's lotus artwork, somatic map, consent defaults, and sanctuary language. The latest synthesis uses the supplied fire-and-water artwork with navy, gold, red, and blue accents.

## Files

- `index.html`: Page composition, richer intake, and review panel.
- `base.css` and `design.css`: Responsive foundation and artwork-inspired visual system.
- `tailwind.css`: Compiled Tailwind utilities (replaces the Play CDN). Rebuild with the command at the top of `tailwind/tailwind.config.cjs` after adding Tailwind classes; CI checks it is current.
- `assets/lotus-fire-water.webp`: Supplied artwork optimized for web delivery, retaining its full composition.
- `app.js`: Interactive map, progress, validation presentation, submission, and downloads.
- `intake-core.js`: Testable data, validation, and delivery functions.
- `tests/intake.test.cjs`: Regression coverage using Node's built-in test runner.
- `tests/e2e.spec.mjs`: Playwright browser checks (render, fill → review → send with FormSubmit mocked at the network layer, the printable plan, the old-address redirect, the science panel, and no page errors). Configured by `../playwright.config.mjs`; nothing is ever sent.
- `AUDIT.md`: Findings, fixes, and remaining limits.

## Run locally

From this folder, run `python3 -m http.server 8000` and open `http://localhost:8000/`. Run regression checks with `node --test tests/intake.test.cjs`. For browser checks, run `npm ci` and `npx playwright install chromium` once from the repository root, then `npx playwright test` (set `E2E_PORT` if port 8791 is busy). CI runs both.

## Publishing and editing

This folder lives in `KNR315/skills-github-pages` on `main`. The existing GitHub Pages branch build publishes it at `/skills-github-pages/neuroKare/`. Changes committed to `main` deploy automatically through the existing Pages build. Repository history retains each revision.

Public booking link: [NeuroKare — Booking & Consent](https://knr315.github.io/skills-github-pages/neuroKare/). The repository's Pages homepage redirects here. The GitHub repository README also links here directly. The bare `https://knr315.github.io/` domain has no personal Pages site and is not the booking URL. FormSubmit receives the explicit full form URL through `_url`, a readable `Form URL` field, and a request-specific canonical referrer. This referrer contains no visitor query parameters or fragments. The readable `Form URL` field was verified in a delivered test email; it provides a working address even when the provider's introductory line uses the bare origin.

Natural-language edits can target this folder's files. Preserve the artwork, copy, consent defaults, and aesthetic unless a change is specifically requested. Request data must never be committed to the repository.

## Delivery

GitHub Pages serves static files. The page POSTs to the pre-existing FormSubmit address in `app.js`; no custom server or appointment database exists. FormSubmit forwards accepted requests by email. The recipient may need to activate FormSubmit in their inbox before delivery works. A positive API response does not prove inbox receipt or confirm an appointment. The frontend reports this distinction explicitly.

The form includes an email-delivery disclosure and consent checkbox. Previewing shows a readable review without sending anything; a separate send action submits the reviewed snapshot. Live session summaries, day/time shortcuts, optional health fields, support-person preferences, JSON exports, manual email drafts, and retries are included. All richer fields are retained in the delivery payload and export.

Answers remain only in the current page until explicitly sent or exported. A refresh loses unsaved answers. No localStorage or public intake storage is added. FormSubmit and the recipient mailbox process submitted data.

Live inbox delivery was verified on October 5, 2026, using an explicitly authorized synthetic test. FormSubmit's one-time activation was completed, the public page reported provider acceptance, and the matching request arrived in the configured Gmail inbox at 1:01 PM Central. The received email retained the request ID, body map, agreements, and complete record. No real client health data was used. Automated regression tests still mock the provider.

Tailwind is compiled into `tailwind.css`. Fonts are self-hosted in `fonts/` (latin WOFF2 files from the npm `@fontsource` packages, with their licences), so the page makes no requests to Google.


## October 8 visual refinement

Restored the original booking-and-consent version after reverting the educational planner. Refined the existing artwork framing, navy/gold palette, serif hierarchy, sequence cards, fieldset panels, touch targets, scent cards, and responsive spacing. Original copy, intake schema, map defaults, delivery, and review behavior are preserved.


## December 16 upgrade

- Tailwind is compiled locally instead of being generated in each visitor's browser. Headless Chrome renders at desktop and phone widths are pixel-identical to the previous styling.
- After review, **Print or save as PDF** produces a clean, branded session plan (contact, timing, body map, atmosphere, boundaries, health flags, agreements). It is built on the visitor's device, is never sent or stored, and notes that it may contain private details.
- `spin-diesel-recovery/` now redirects here, so earlier shared links keep working without a second copy of the code.
- GitHub Actions runs the regression tests, syntax checks, and the compiled-CSS check on every push and pull request.
- Cormorant Garamond, Outfit and Syncopate are served from `fonts/` instead of Google Fonts, so visitors' IP addresses no longer go to Google. Same families, weights and styles; `font-display: swap`.
- `_config.yml` excludes test tooling (`package*.json`, `playwright.config.mjs`, `node_modules`, `neuroKare/tests/`, `neuroKare/tailwind/`) from the published site, alongside Jekyll's default excludes. Keep the trailing slash on folder entries: Jekyll excludes by path prefix, so `neuroKare/tailwind` would also hide `tailwind.css`.

## The science, honestly

A collapsed "Why recovery work" panel above the booking form summarizes what four peer-reviewed reviews say about massage for athletes and active people: small reductions in soreness, mixed findings on perceived fatigue, a small flexibility change, and no clear performance gain. Each claim is hedged and cited with DOI and PubMed links (Davis 2020, Poppendieck 2016, Dupuy 2018, Dakić 2023), and the panel ends with a not-medical-advice line. None of the cited reviews focused on pole or aerial athletes. Re-check the sources before changing the wording; do not add claims without a citation.
