# Riflessi deployment constraints

- Production is deployed on Vercel at `https://riflessiautocare.ca`, the one canonical address, and `NEXT_PUBLIC_SITE_URL` in production must match it exactly. In Vercel → Domains, `www` must redirect to it with a 308, never the other way; check with `curl -sI https://www.riflessiautocare.ca/` (expect `308` to the bare domain). Verify meaningful changes against a preview deployment.
- `.github/workflows/ci.yml` gates every pull request on lint, typecheck, unit tests, and build. Node comes from `.nvmrc`, so CI and both dev machines resolve the same version. Vercel reads `engines.node` in `package.json` instead, which is pinned to the same major (`22.x`): move the two together.
- Keep secrets and production values in Vercel, never in the repository.
- `NEXT_PUBLIC_SITE_URL` supports canonical and metadata output. The production build throws without it, so CI supplies a placeholder origin for the build step only — production still reads the real value from Vercel.
- `BOOKING_WEBHOOK_URL` and `CONTACT_WEBHOOK_URL` (Formspree form endpoints) are required for production delivery of the booking and contact forms. Without them, production fails loud. Vercel previews and local dev log the lead instead, so testing never emails the owner unless a preview is given the variables on purpose.
- `SLACK_ALERT_WEBHOOK_URL` (a Slack incoming webhook for a private channel, production only) receives every lead that fails to deliver. Changing it needs a redeploy. Without it the site still works, but a failed lead is only in the runtime log.
- Do not change booking delivery, legal pages, security headers, analytics, or route redirects without owner approval and end-to-end verification.
