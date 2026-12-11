# Riflessi decision log

## 2026-12-11 — Phones start sharp and step down only where it helps

**Decision:** Touch devices draw the car at up to 2× and try 1.5×, then 1×, when it runs under 40 frames a second. If a lower step isn't clearly faster, the stage goes back up (`src/components/cinema/pixel-density.ts`).

**Reason:** The owner saw a soft car on their phone. A low frame rate doesn't always mean the picture is too heavy: Low Power Mode holds an iPhone at 30, where fewer pixels only blur the car.

**Consequence:** A slow phone changes resolution in its first seconds on the stage. The owner checked the result on their own phone, including in Low Power Mode.

## 2026-12-11 — Payment, cancellation, and how long details are kept

**Decision:** Half the agreed price is due at drop-off and the rest at pickup, with nothing charged at booking. Cancelling or moving an appointment takes 24 hours' notice, with no fee before drop-off. Requests that don't lead to work are kept for at least a year and deleted within 18 months, and records of work done are kept for six years after the end of the tax year. No phone number is published.

**Reason:** The owner set the 50% and the phone answer, and asked for the cancellation terms to follow other detailers in the area. Of the few that publish terms, those taking no deposit at booking mostly ask for 24 hours; some add a fee of about $50. Without a deposit or a card on file, a fee would be hard to collect. Six years is the Canada Revenue Agency's general rule. BC's privacy law requires at least one year when information is used to make a decision about someone, so requests are kept that long, with six months to clear them out. The liability limit now names the agreed price instead of the amount paid, because only half is paid while the work is being done.

**Consequence:** The owner has to delete old requests from the inbox to keep the privacy policy true. If no-shows become a problem, the next step is a deposit at booking with a 48-hour window, which is what local shops that take deposits use.

## 2026-12-11 — A lead that fails to deliver goes to Slack

**Decision:** When Formspree refuses or can't be reached, or a webhook variable is missing on the live site, the whole lead is posted to the owner's private Slack channel (`src/lib/alert.ts`, the same module as Driftpilot's). It is sent once, after the response, and never changes what the visitor sees.

**Reason:** A failed lead used to reach nobody unless the visitor sent the pre-filled email. Vercel's runtime log keeps it only briefly.

**Consequence:** Slack is now one of the services that can hold customer details, so the privacy policy names it. The alert needs `SLACK_ALERT_WEBHOOK_URL` in production.

## 2026-12-10 — A capped intro covers the homepage while the car loads

**Decision:** A fresh landing on the homepage opens on a full-screen intro (`IntroCurtain`), held until the car is ready, so the page is revealed with the car already on stage. The owner chose a capped intro over one that waits for the car however long it takes, and over a loader inside the car's window that would leave the copy showing.

- It is shown only where the stage will run, decided before the first paint by an inline script that applies the stage's own checks, apart from WebGL (`intro.ts`, tested against `decideCapability`'s thresholds). It is not shown again in the same visit, nor on a reload, the back button, or a link to a section.
- It stays up at least 2.5 s and never more than 4 s from landing. "Skip intro" and Escape lift it. If the car is not ready by the cap, the page shows as before and the car fades in when it arrives.
- 2.5 s is enough for the eyebrow and headline at an average adult reading speed (238 words a minute, Brysbaert 2019), plus a first try of the light. The hint needs about 3 s more. Instead of holding everyone that long, it is repeated beside the car once the intro lifts and the car is on stage (`LightHint`). It goes when the light is moved or the page scrolls, but not in its first 1.5 s, and after 6 s at most. The owner chose this over a 3.5 s minimum and a 5 s cap.
- The markup is server-rendered with `hidden` and is only shown by that script. If the page's JavaScript never runs, CSS lifts it at 4.5 s. A page that hydrates after that never shows it again, and one that hydrates after the 4 s cap fades it without taking scroll or focus.
- If no car is coming after all (no WebGL, or the download failed), it lifts at once instead of holding the minimum.
- While it is up, the page behind is inert and can't scroll, Lenis included. Once lifted, it stays lifted.
- While it is up, touch devices start the 3D download at once. This is an exception to the rule below that the download waits for page load and idle.

**Reason:**

- The light play is the page's main idea, and the intro says so before anything else. Revealing a page whose car arrives seconds later undersells it.
- A cap keeps a slow connection from standing between a visitor and the booking button. Showing it only on fresh landings keeps it out of the way of returning readers and of `useKeepPlace`.

**Consequence:**

- On capable devices the copy and the booking button are covered for 2.5–4 s on the first homepage visit of a session. The "never block" rule is relaxed for this one, capped moment, and nowhere else.
- Lighthouse mobile is unchanged against #27 on the same machine: median of 5, both 93, simulated LCP 3.1 s, CLS 0, blocking time 100 ms against 110 ms. The hero paints under the intro at once (observed LCP about 70 ms in both). The 99 / 0.9 s recorded for #27 came from a different Lighthouse setup.
- **Release gate (auditor, P1-3):** after deploying, watch Vercel Speed Insights for the homepage on mobile for a week. If INP p75 goes above 200 ms, or LCP p75 above 2.5 s, against the 1.1.0 baseline, go back to deferring the phone download to load and idle. The lab can't measure this, because it needs a phone's GPU.
- A long shader compile on a slow phone freezes the main thread, and Skip, Escape and the cap with it, until it ends. This predates the intro, but the visitor now waits behind a Skip button during it.
- The intro's wording came from `content-strategist` and was approved by the owner. It drops "showroom" per the copy rule in `cinema.ts`, and makes no claim about the business.
- The text the intro showed on a timer is not lost when it lifts: the hint beside the car repeats it (WCAG 2.2.1, Timing Adjustable).

## 2026-12-10 — Phones and tablets get the homepage stage

**Decision:** Touch devices get the interactive car. This reverses the gate that kept the stage to wide screens with a mouse.

- Phones have their own camera positions and scroll feel, tuned by the owner, with the car below the copy. Upright tablets share them; sideways tablets use the desktop layout and positions. Tablets first used desktop's both ways, and the owner changed it once it was clear that, upright, the fade behind the copy hid most of the car.
- Phones turned sideways get the car too, beside the copy. They first kept the static page for lack of room, and the owner asked for the car there. They have no camera positions of their own: the desktop picture is fitted under the header, against the right-hand edge, so retuning desktop retunes them.
- The room for the car is in the page from the first paint, and a device that turns out not to get it closes the gaps. Adding the room later made a reload land on the wrong section.
- Scrolling on touch stays native: no Lenis and no settle. The camera rests on each act through the hold alone.
- The 3D download waits until the page has loaded and gone idle.

**Reason:**

- The light play is the homepage's main idea, and phone visitors never saw it.
- One set of camera positions cannot serve both shapes: beside the copy on a wide screen, below it on a narrow one.
- Gliding the page at the end of a flick fights the phone's momentum and the visitor's thumb, which breaks the "never block the scroll" rule.

**Consequence:**

- A phone visit downloads about 1.7 MB more. Lighthouse mobile (median of 5, local production build) went from 100 to 99, with LCP unchanged at 0.9 s, no layout shift, and blocking time from 9 ms to about 100 ms.
- Anything that changes the car or an act's copy length now has two framings to check.
- The hero keeps its phone layout from the first paint, before the device is known to be capable. Deciding later shifted the page as it loaded (CLS 0.20).

## 2026-12-08 — The homepage stage is played with, not just watched

**Decision:** The visitor steers the light on the homepage car, and the camera rests on each act while its copy is on screen.

- The light follows the pointer by rotating the baked environment (`scene.environmentRotation`), not by moving or re-baking a light.
- The rest is a soft hold: a flat stretch in the scroll-to-pose mapping (`holds.ts`), plus a forward-only settle that glides a stopped wheel gesture onto an act just ahead (`settle.ts`).
- There are no timed scroll locks and no snap-to-nearest.

The owner chose the soft hold over "one act per swipe" and a timed lock, and wants the same interaction on phones (finger position steers the light), then a dirty → clean before/after on the model.

**Reason:**

- Rotating the environment moves every reflection on the paint for the cost of one uniform. Re-baking a moving `Lightformer` would render the cube map every frame, which a phone can't afford.
- A timed lock is scroll-jacking: it works badly with assistive tech and stands between visitors and the booking form.
- Lenis's Snap plugin was tried first and rejected:
  - Snapping to the nearest act pulled a reader who scrolled gently from the hero straight back to the top.
  - It ignores touch, which the phone version needs.

**Consequence:**

- Desktop only at the time, because `capability.ts` kept phones and tablets off the stage. Reversed on 2026-12-10, above.
- The feel is owner-tunable in the Stage Tuner's "Interaction" group (`docs/maintenance/STAGE-TUNING.md`).
- The light's direction is judged by eye: on a curved body seen at three-quarters, the highlights slide along the panels rather than straight across the screen.

## 2026-10-06 — Releases are tagged on `main`

**Decision:** Cut numbered releases the same way as Driftpilot. Each release is an annotated `vX.Y.Z` tag on the merge commit of its release PR, with a GitHub release whose notes come from that version's section of `11-release-notes.md`. `package.json` carries the latest release's version. The first is `v1.0.0`, tagged on the merge of #20 (`d07bc5f`) once the owner confirmed on 2026-10-06 that one real submission from each form had reached the inbox.

**Reason:** A tag gives each production state a name to point to in a rollback, a bug report or a conversation with the owner. Tagging the release PR's merge commit, not whatever `main` is at the time, keeps the tag on exactly the state the release notes describe. #21 merged before `v1.0.0` was tagged, so it is not part of that release.

**Consequence:**

- Versioning follows SemVer as it applies to a website: a patch for fixes, copy and docs; a minor for new capability, such as the `/locations` pages or a failed-booking alert; a major for a change of phase.
- The version bump and its release notes go through a normal PR. The tag and the GitHub release are created only after the owner merges it.
- Merged work that has not been released is listed under "Unreleased" in `11-release-notes.md` until the next release PR moves it under a version.

## 2026-09-29 — Release 1.0.0: launch content confirmed

**Decision:** Tag the live site as 1.0.0. The owner confirmed every price in `src/lib/content/pricing.ts` and the "6h+" Signature Full Detail figure in `stats.ts` as real, so they are no longer placeholders.

**Reason:** The site is public on its own domain, and both forms are wired to deliver to the business inbox through Formspree. The prices and the hours figure are no longer placeholders. A tag gives the launch a fixed point to compare against or roll back to, so it is cut only after one real submission from each form on the live site has reached the inbox (not Formspree's spam tab).

**Consequence:** Prices and stats change only with the owner's sign-off. The sign-off does not cover imagery, and these stay open after launch:

- `/about` still shows stock bay and craftsman frames beside copy about the bay (`docs/maintenance/IMAGE-CREDITS.md`: "not this bay or this owner").
- The owner hasn't ruled on the showcase photos presented as "Il Portfolio" on the home page and `/gallery`. Their multi-bay shop setting may contradict the outdoor-bay copy.
- `IMAGE-CREDITS.md` still calls all 12 credited images stock, though some are now the owner's own.
- A lawyer's review of the legal pages and their `TODO(owner)` gaps, and whether to publish a phone number.

Until those are settled, no role should present the gallery or `/about` imagery as proof of this bay's work.

## 2026-09-28 — riflessiautocare.ca (no www) is the canonical address

**Decision:** Serve the site at `https://riflessiautocare.ca`. `www.riflessiautocare.ca` redirects to it with a permanent 308.

**Reason:** The canonical links, sitemap, `robots.txt`, JSON-LD, and email domain already use the bare domain. Redirecting the other way would leave every canonical URL pointing at a redirect, and Google would get conflicting signals about the site's address.

**Consequence:** `NEXT_PUBLIC_SITE_URL` in Vercel production and the fallback in `src/lib/seo.ts` stay `https://riflessiautocare.ca`. Any domain change updates the Vercel redirect and that variable together.

**Status:** when this was decided, Vercel still redirected the bare domain to `www`. The owner flipped it on 2026-09-29; `www` now returns 308 to the bare domain, and the check in `ai-context/07-deployment.md` passes.

## 2026-09-28 — Formspree delivers booking and contact leads

**Decision:** Deliver both forms through the owner's Formspree form endpoints, one per form, set as `BOOKING_WEBHOOK_URL` and `CONTACT_WEBHOOK_URL`. The Server Actions post to them server-side. Add a "Questions first?" contact form below the booking form on `/contact`.

**Reason:** Formspree emails each submission to the business inbox with no backend to run. Posting from the Server Action keeps Zod validation, the spam gate, retries, and the fail-loud mailto fallback in one place. Formspree's `email` field becomes the Reply-To and `subject` the subject line, so the owner can reply straight from the inbox.

**Consequence:** A missing endpoint in production makes that form fail loud rather than lose leads. Formspree's own plan limits and spam filtering now apply to every lead. Moving to a CRM later means changing the webhook URL and `toWebhookPayload` in `src/lib/leads.ts`, not the forms. The privacy policy names Formspree and its US storage.

Owner choices made with it (2026-09-28):

- **Spam filter:** Formspree can flag a real lead as spam. The visitor then sees a success message and no email is sent, and the API can't tell us. The owner checks the Formspree spam tab weekly until there is a track record, rather than paying for the plan that allows "Relaxed" filtering.
- **Free-text limit:** the contact message and booking notes are capped at 2,000 characters.
- **Previews:** without the webhook variables, Vercel previews log the lead and show success, like local dev. Only the live site (`VERCEL_ENV=production`) fails loud.
- **Timing check** (added after the post-merge review): the page reports how long it had been open when the form was sent, measured on its own clock from page load, so no two clocks are ever compared. A submission without that time (JavaScript off, or sent before the page's scripts load) is delivered with a `[No timing check]` subject and a neutral note, never discarded. Only the honeypot and a reported time under 3 s are discarded.
- **Cost of that:** bots that skip JavaScript and the honeypot now reach Formspree and count against the monthly quota, which both forms share (50 on the free plan). Once it runs out, Formspree refuses posts and every lead falls back to the email link until the month resets. That is loud, not silent. The owner watches Formspree's 50/75/90% usage emails and how many `[No timing check]` emails arrive, and hardens the gate only if unchecked spam actually shows up.

## 2026-09-28 — Vitest for unit tests; CI gates lint, typecheck, test, and build

**Decision:** Adopt Vitest for unit tests of pure logic, and run `npm test` in CI between typecheck and build. This supersedes the "lint, typecheck, and build only" gate below. Its first suite covers the booking form's fallback mailto link (`src/lib/mailto.test.ts`).

**Reason:** The fallback link's encoding had already regressed once (spaces written as "+"), and the fix depends on details a later cleanup could quietly undo. Vitest is the runner the Next.js docs set up. Vite 8 resolves the `@/*` alias from `tsconfig.json` itself, so the setup needs one dev dependency and a five-line config.

**Consequence:** Tests live next to the code as `src/**/*.test.ts` and run in Node. Component, E2E, and accessibility tests would need jsdom or Playwright, which have not been added. `@types/node` moved to `^22` to match `.nvmrc` and Vitest's peer range.

## 2026-07-30 — CI gates lint, typecheck, and build only

**Decision:** Adopt Driftpilot's CI workflow without its Lighthouse stage.

**Reason:** The three cheap gates catch the regressions that actually occur and run in a couple of minutes. A performance gate needs thresholds this repository has not measured yet — a budget guessed at rather than measured either fails constantly or asserts nothing, and both teach the team to ignore the check.

**Consequence:** Performance regressions still reach production undetected until a `lighthouserc.json` exists. That work stays on the backlog, and the numbers must come from measuring this site, not from copying Driftpilot's.

## 2026-07-30 — Establish AI context baseline

**Decision:** Introduce a concise `ai-context/` layer grounded in the repository and `docs/project-analysis.md`.

**Reason:** Enable consistent Claude Code collaboration without replacing code, project analysis, or owner approval as sources of truth.

**Consequence:** Update this log and the relevant context document when an accepted decision changes architecture, conversion, brand, or delivery behavior.
