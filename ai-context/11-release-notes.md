# Riflessi release notes

Each release is tagged `vX.Y.Z` on `main` and published as a GitHub release. Milestones are listed under the release that shipped them, newest first.

## v1.2.0 — 2026-12-11

A first visit now opens on a short intro, the car is sharper on phones, and the site is easier to use with a keyboard or screen reader. No change to pricing, routes, or how bookings are sent.

### 2026-12-11 — A sharper car on phones (#33)

- Phones and tablets draw the car with up to 78% more pixels than before. One that runs slowly tries a softer picture, and keeps it only if that makes it smoother.
- Fixed: an iPhone in Low Power Mode dropped the car to a blurry picture for the rest of the visit. It now softens for about 3 seconds near the start, then goes back to sharp.
- Some phones will run the car less smoothly than in 1.1.0 in exchange.

### 2026-12-11 — Accessibility fixes (#30)

- Every page has a main landmark, the phone booking bar is announced as navigation, and the photo carousel is announced as a list.
- The footer's 3D-model credit, the notes under the film, and the process step numbers on the homepage are easier to read.
- The logo's link text matches its label.

### 2026-12-11 — Speed and maintenance (#31, #32)

- The first two photos in the "Il Portfolio" carousel load only when a visitor gets near them, which saves 54 KB on homepage visits that don't reach it.
- The site runs on Node 22, the version CI tests. Dependabot proposes dependency updates.

### 2026-12-10 — An intro while the homepage car loads (#28)

- A first visit to the homepage opens on a short intro that tells visitors they can move the light, then lifts with the car already on stage. It stays at least 2.5 s and never more than 4 s from landing. "Skip intro" and Escape lift it at once. Over it, a soft light follows the cursor or a finger.
- Once it lifts, a small hint beside the car repeats how to move the light. It goes when you move the light or scroll, or after a few seconds.
- It plays once per visit, and only on devices that get the car. A reload, the back button and links to a section (`/#services`) go straight to the page. Reduced-motion, data-saver, low-powered and no-JavaScript visitors never see it.
- While it is up, phones start downloading the car straight away instead of waiting for the page to go idle. No change to copy, routes, pricing, or how bookings are sent.

## v1.1.0 — 2026-12-10

The homepage car becomes something visitors play with, on desktop, phones and tablets. No change to pricing, routes, or how bookings are sent.

### 2026-12-10 — The homepage car comes to phones and tablets (#27)

- Phones and tablets now get the interactive car, and a finger steers the light while the page scrolls as normal. On phones the car sits below the copy, with its own camera positions and a longer rest on each act. Tablets use the phone layout held upright and the desktop layout on their side. A phone turned sideways shows the car beside the copy.
- Turning a phone or tablet keeps you on the section you were reading.
- On phones, the bar at the bottom of the screen now has "See Packages & Pricing" beside "Book a Detail", and the hero's own copies of those buttons are gone.
- The car downloads only after the page has loaded, so the copy and the booking button are never kept waiting. It adds about 1.7 MB on phones.
- Reduced-motion, data-saver and low-powered visitors keep the static page. If the car fails to download or the phone runs short of memory, the page carries on without it.
- Fixed, on desktop too: coming back to the homepage from another page showed the car in the wrong paint and sitting too low.
- Fixed, on desktop: a keyboard or scrollbar jump made right after a wheel scroll could be pulled onto a section.
- The dev Stage Tuner has a phone preview and can save and load a session as JSON. No change to copy, routes, or how bookings are sent.

### 2026-12-08 — Play with the light on the homepage car (#25)

- On desktop, the light on the homepage car follows the cursor: move it and the reflections slide across the paint and the plinth.
- The camera now rests on each act while its copy is on screen, so there's a still car to light. A wheel scroll that stops just short of an act glides onto it. Scrolling is never blocked or pulled backwards, and keyboard scrolling is unchanged.
- The feel is tunable in the dev Stage Tuner ("Interaction"). No change to content, routes or booking. At this point phones and reduced-motion visitors still got the static page.

## v1.0.1 — 2026-12-08

A patch release: the security fixes published since 1.0.0, and the re-framed homepage car. No change to content, routes, pricing, or booking.

### 2026-12-08 — Security patch: Next.js 16.5.1 (#24)

- Next.js 16.3.6 → 16.5.1, with `eslint-config-next` to match. This clears the critical Next.js advisories published since 1.0.0. Two apply directly: a Server Actions denial of service (both forms submit through Server Actions) and SSRF in Image Optimization (`next/image` serves the site's photography). The others cover setups this site doesn't use — `use cache`, SVG through the image optimiser, Draft Mode, the Edge runtime, and self-hosting (it runs on Vercel) — and are cleared with the rest.
- Lockfile-only fixes for the rest: `cross-spawn` (critical, Windows-only command injection), `zod` 4.6.7 (memory exhaustion while validating oversized collections), `source-map-js`, and the dev-only `vite`, `vitest`, and `minimatch` advisories.
- `npm audit` reports 0 vulnerabilities, dev dependencies included. No change to content, routes, or behaviour: the same 21 static routes build, and the homepage stage renders.

### 2026-10-02 — Homepage car re-framed (#21)

- Five of the seven acts in the homepage's scroll sequence are re-framed from the owner's own Stage Tuner session. The opening act now shows the whole front of the car instead of cropping the nose at the screen edge, and the reveal, finishes and invitation acts sit the car further into the right half, clear of the copy.
- The camera path was checked against the car's real mesh: it never comes closer than 2.05 scene units.
- Desktop only, since phones and reduced-motion never load the 3D stage. No change to content, routes, booking, or bundle size.

## v1.0.0 — 2026-09-29

Riflessi Auto Care is live at https://riflessiautocare.ca (`www` redirects to it).

Tagged on 2026-10-06 at the merge of #20 (`d07bc5f`), once the owner confirmed that a real booking and a real question from the live site had both reached the inbox.

**What's live**

- Home with the scroll-driven cinematic stage (progressive enhancement: phones and reduced-motion get the static page), services and a page for each of the four services, pricing, gallery (film hero, before/after slider), about, contact, privacy, terms, and thank-you.
- Booking and "Questions first?" contact forms on `/contact`. Each delivers server-side to its own Formspree endpoint, which emails `hello@riflessiautocare.ca`. Server-side validation; honeypot and page-timing spam checks; retries; a fail-loud fallback that pre-fills an email if delivery fails. A lead the timing check can't vouch for (JavaScript off, or sent before the page loaded) is delivered flagged `[No timing check]`, never dropped.
- The Riflessi "R" mark in the header and footer; SVG favicon, `favicon.ico`, Apple touch icon, and a JSON-LD logo, all built from one traced path.
- SEO: canonical URLs, sitemap, robots, Open Graph image, and `AutoRepair` / `Service` JSON-LD for the five Metro Vancouver cities.
- Vercel Analytics and Speed Insights.

**Security**

- Next.js 16.2.7 → 16.3.6. This fixes a critical advisory (including a denial of service through Server Actions, which both forms use) and clears the `postcss` and `sharp` advisories. `npm audit` reports 0 vulnerabilities.
- HTTPS with HSTS, `nosniff`, `SAMEORIGIN` framing, and a strict referrer policy.

**Quality gates**

- CI runs lint, typecheck, Vitest (33 tests), and build on every pull request.

**Known gaps (not blocking launch)**

- The legal pages are plain-language drafts awaiting a lawyer's review, with `TODO(owner)` gaps.
- Imagery isn't settled. `/about` still shows stock frames of another bay and craftsman beside copy about this bay. The owner hasn't ruled on whether the showcase photos ("Il Portfolio" on the home page and `/gallery`) fit the outdoor-bay copy. `docs/maintenance/IMAGE-CREDITS.md` still lists all 12 credited images as stock, though some are now the owner's own.
- No Content-Security-Policy, Lighthouse CI gate, or failed-booking alert yet (see the roadmap).
- `/locations/[slug]` pages for the five cities are still to come.

### 2026-07-30 — Continuous integration

- Added `.github/workflows/ci.yml`: lint, typecheck, and build on every pull request and on `main`.
- Closes the first item under "Engineering protection"; tests and the Lighthouse gate remain open.

### 2026-07-30 — AI context baseline

- Added project context, working rules, roadmap, and a Claude Code entrypoint grounded in the repository analysis.
- No production behavior, public content, dependency, or deployment configuration changed.
