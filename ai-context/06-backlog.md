# Riflessi backlog

## Launch readiness

- Have the legal pages reviewed and fill their remaining `TODO(owner)` gaps: the registered business name (not registered yet), insurance, and deleting Formspree's copy.
- Every six months, delete questions and unbooked requests that are over a year old from the inbox, and old alerts from Slack. The privacy policy promises the inbox part within 18 months.
- Ask the lawyer what happens to the half already paid if someone cancels after drop-off, and whether declining a booking counts as a decision under PIPA s. 35.
- Mention half at drop-off where people book. Today it is only on `/terms`, which the booking form doesn't link to.
- Replace the six stock photos with Riflessi's own. The owner is keeping them for now (2026-12-11). Landscape, 4:3, at least 1600 × 1200, with no house numbers, plates or other brands:
  - `/about`: `polished-paint-reflection.jpg`, `about-bay.jpg`, `about-craft.jpg`
  - Homepage: `why-bay.jpg`, `why-single-vehicle.jpg`, `why-craftsman.jpg`
- Look again at the "Il Portfolio" photos, which stay for now (2026-12-11). Some show what looks like an indoor multi-bay shop, while the copy describes an outdoor bay.
- Replace the illustrative gallery film once there is real footage.

## Engineering protection

- Test `sendToCrm`'s 5xx retry/backoff and request timeout. Validation, the timing gate, payload shaping and no-retry-on-4xx are already covered.
- Add a `lighthouserc.json` and wire a Lighthouse step into CI; Driftpilot's config is the reference.
- Add a scoped Content-Security-Policy.
- Add error monitoring with alerting for the rest of the site. Failed leads already alert Slack.

## Growth

- Build location pages for the existing Metro Vancouver local-SEO strategy.
- Establish a sustainable content process before adding the planned guides hub.
