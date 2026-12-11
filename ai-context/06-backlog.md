# Riflessi backlog

## Launch readiness

- Have the legal pages reviewed and fill their remaining `TODO(owner)` gaps: the registered business name (not registered yet), insurance, and deleting Formspree's copy. Confirm one real submission from each form on the live site reaches the inbox.
- Every six months, delete questions and unbooked requests that are over a year old from the inbox, and old alerts from Slack. The privacy policy promises the inbox part within 18 months.
- Ask the lawyer what happens to the half already paid if someone cancels after drop-off, and whether declining a booking counts as a decision under PIPA s. 35.
- Mention half at drop-off where people book. Today it is only on `/terms`, which the booking form doesn't link to.
- Replace all temporary stock photos with legitimate Riflessi photography.

## Engineering protection

- Test `sendToCrm`'s 5xx retry/backoff and request timeout. Validation, the timing gate, payload shaping and no-retry-on-4xx are already covered.
- Add a `lighthouserc.json` and wire a Lighthouse step into CI; Driftpilot's config is the reference.
- Add a scoped Content-Security-Policy.
- Add error monitoring with alerting for the rest of the site. Failed leads already alert Slack.

## Growth

- Build location pages for the existing Metro Vancouver local-SEO strategy.
- Establish a sustainable content process before adding the planned guides hub.
