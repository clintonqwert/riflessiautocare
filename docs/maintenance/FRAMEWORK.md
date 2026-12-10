# Automotive Service Website Framework — V1

Riflessi Auto Care is Version 1 of a reusable website framework for local
automotive service businesses, built on the Driftpilot architecture
(github.com/clintonqwert/driftpilot-site). This doc is the reuse contract:
what stays generic, what is Riflessi-specific, and how V2 (the next client)
becomes a content + token swap.

## The three swap layers

| Layer | Location | Swap effort for a new client |
|---|---|---|
| **Theme** | `src/app/globals.css` `@theme` + `src/lib/design-tokens.ts` | Replace token *values* only. Never rename tokens; components consume semantic names (`bg-surface`, `text-accent`) exclusively. |
| **Content** | `src/lib/content/*` + `src/types/content.ts` | Rewrite the data modules (services, pricing, process, gallery, faq, stats, site facts, navigation). Pages fetch through accessors and never hardcode business facts. |
| **Fonts** | `src/app/layout.tsx` (next/font) + `--font-*` tokens | Swap the two font imports; the serif/sans split is structural. |

Everything else — components, pages, SEO builders, the lead pipeline — is the
framework and should survive re-branding untouched.

## Inherited guardrails (from Driftpilot, still binding)

1. Pages fetch through `lib/content/*` accessors; components never fetch.
2. Semantic tokens only in components; raw hex confined to
   `design-tokens.ts` consumers (currently `opengraph-image.tsx`).
3. `buildMetadata` + a `seo.ts` JSON-LD builder on every route; new schema
   types are added as builders, never inlined per-page.
4. `ScrollReveal` + `[data-reveal]` CSS is never rewritten (encodes no-JS,
   pre-hydration, reduced-motion, and transition-hijack fixes).
5. The form → server action → `crm.ts` pipeline keeps its honeypot,
   time-gate, and value-echo behavior; change the POST target, not the
   interface.
6. No new client component without a reason; third-party embeds use a
   click-to-load facade.
7. Business claims in copy must trace to `src/lib/content/site.ts` or a
   content module (the no-invention rule).

   **Owner-supplied photography is stripped of metadata before it ships.**
   `npm run optimise-assets` handles it; the reason is that camera EXIF carries
   GPS, and these photos are taken at a home address the site deliberately
   withholds until a booking is confirmed. Shipping originals would publish the
   one fact the copy protects.
8. **Imagery carries the same burden as copy.** A stock photo is safe where it
   depicts nothing specific about the business. Where a frame stands for the
   bay, the owner, or a customer's vehicle, only genuine photography can make
   the claim it implies. Licensed photos carry a `PhotoCredit`;
   `components/shared/PhotoCredit.tsx` holds the attribution and UTM rules so
   compliance is structural rather than remembered.

   **Current status (owner decision, 2026-07-28): all 12 frames hold temporary
   stock**, so the layout can be reviewed with real photographs in it. Real
   assets land in a following PR. The paths are stable and semantic — replacing
   the files needs no code change. Full inventory, and the caveats that apply
   while this holds, live in `docs/maintenance/IMAGE-CREDITS.md`.

## Riflessi-specific additions (part of the framework going forward)

- `ui/icons.tsx` — inline SVG set, 24px grid, 1.5px stroke, currentColor.
- `ui/SectionHeading.tsx` — eyebrow + display heading + signature hairline.
- `shared/MediaFrame.tsx` — the single image treatment; gradient placeholder
  until real photography exists, so photo drops are additive.
- `shared/BeforeAfterSlider.tsx` — before/after with a draggable divider.
  Replaced `BeforeAfterPair`, which showed two frames side by side with no JS
  (owner request, 2026-08-11). The trade is deliberate: it is now a client
  component, but both images are in the DOM with real alt text regardless of
  interaction, so nothing is gated behind a drag. It is a real `role="slider"`
  — focusable, arrow keys, Home/End, and a percentage announced to screen
  readers — because a div with pointer handlers would have been reachable by
  mouse only. **Pairs must be shot from one camera position**, or the car
  appears to jump as the handle moves.
- `shared/VideoFeature.tsx` — click-to-load film facade. Only the poster loads
  until play is pressed, which is the same rule the framework applies to
  third-party embeds; a detailing film is tens of megabytes on a page that
  already carries a 2 MB car model.
- `shared/StatsBand.tsx` + `shared/CountUp.tsx` — animated counters with
  server-rendered final values (reduced-motion/no-JS safe).
- `layout/StickyBookBar.tsx` — mobile-only persistent booking and pricing CTAs
  (body carries matching bottom padding in `layout.tsx`).

## Client JS census

`"use client"` appears only in: `NavBar`, `BookingForm`, `ScrollReveal`,
`CountUp`. Keep it that way; sections and pages stay server components.

## The cinematic homepage template (`components/cinema/`)

A scroll-driven 3D stage, built to be re-skinned for other automotive trades
(PPF, tint, wrap, ceramic-coating specialists) without touching components.

### What you change to adapt it

1. **`src/lib/content/cinema.ts`** — the whole adaptation surface. Seven acts,
   each pairing its copy with a camera pose (`pose`, and `phonePose` for
   phones), an exposure value, and a `finish`
   value (0 = bare corrected paint, 1 = cured coating). Rewrite the acts and
   you have a different business's story on the same rig.
2. **The palette** in `globals.css` `@theme` (mirrored in `design-tokens.ts`).
   The lighting rig reads `NERO.accent` and `NERO.fg` directly, so a token swap
   re-skins the scene along with the site.
3. **Slots** — `page.tsx` passes server-rendered nodes keyed by act id. Nothing
   business-specific lives inside the sequence component itself.

Acts can be added or removed freely; `pose.ts` interpolates across whatever
length the array is.

### Rules this template must keep

1. **Copy is never trapped in the canvas.** Every act renders as an ordinary
   `<section>` with real headings and paragraphs, server-rendered. The stage is
   decoration layered behind it. Verify with `curl | grep` before shipping —
   if a headline only exists in WebGL, it does not exist.
2. **Capability gates the import, not just the render.** `capability.ts`
   decides before `next/dynamic` resolves, so a reduced-motion visitor, a
   save-data connection or an underpowered device never downloads
   three/drei/gsap/lenis. Phones and tablets do get the stage, but only once the
   page has loaded and gone idle, and never Lenis.
3. **`ssr: false` stays inside a Client Component** — required for the code
   split to actually happen (`next/dist/docs/01-app/02-guides/lazy-loading.md`).
4. **One `useFrame` owner.** `StageDirector` samples the pose once per frame and
   drives camera, exposure, and material. Do not add competing render loops.
5. **Scroll progress is a mutable box, not React state** (`scroll-progress.ts`).
   Putting a per-frame value into state puts the whole tree in the animation
   loop. The pointer position that steers the light (`light-input.ts`) follows
   the same rule.
6. **Never block the scroll.** The camera rests on each act through a flat
   stretch in the scroll-to-pose mapping (`holds.ts`), and a stopped scroll
   only ever glides *forward* onto an act (`settle.ts`). No timed locks and no
   snap-to-nearest: the booking CTA must always be one ordinary scroll away,
   and keyboard and scrollbar scrolling must land exactly where they were sent.
7. **Lenis is homepage-scoped.** It mounts with the sequence and is destroyed on
   unmount, so every other route keeps native scrolling — which is what
   assistive tech and find-in-page behave best with.
8. **The page's height is final from the first paint** for anyone getting the
   stage. Room for the car is CSS (`car-room`), not something script adds later,
   because browsers restore a reload before or after that moment as they please.
   Turning a phone does change every height, so `useKeepPlace` remembers the
   section being read rather than a pixel position.
9. **The stage pauses off screen.** An IntersectionObserver flips `frameloop`
   to `never`; the page continues for several sections below the sequence.
   **A broken stage never breaks the page.** `StageBoundary` catches a failed
   download, a lost WebGL context rebuilds the scene twice at most, and either
   way the fallback and the copy stay.
10. **One asset, licensed and documented.** The car is a CC BY 4.0 model
   (`docs/maintenance/STAGE-MODEL.md`); the environment is still baked from
   `Lightformer` planes, so no HDR is fetched. The attribution the licence
   requires is rendered in the footer. Three procedural attempts preceded this
   and all read as a blob — the honest lesson is that a convincing car is
   modelling work, not parameter tuning.
11. **Look at it.** Three procedural attempts at the car passed every numeric
   check — normals, proportions, no tears — and all three looked wrong. A
   geometry harness measures whether a mesh is *valid*, never whether it is
   *good*. The scene can be screenshotted headlessly (`STAGE-TUNING.md`); do
   that before claiming a visual change works.

### Tuning the look

Everything lives in `stage-config.ts` as `STAGE_DEFAULTS`, and a dev-only
panel (`StageTuner`) drags them live — `npm run dev`, panel bottom-right,
"Copy values" to paste back. Full reference and preset starting points:
**`docs/maintenance/STAGE-TUNING.md`**.

The panel never reaches production: its import sits behind a
`process.env.NODE_ENV === "development"` branch the bundler resolves at build
time. Confirm with a grep over `.next/static/chunks` after any change to that
wiring.

Two things deliberately stay out of the panel:

- **The car's shape** — fixed by the model. The panel exposes only its scale.
- **The seven camera poses** — `src/lib/content/cinema.ts`. Those are content,
  not look: changing them changes the story. Re-run the camera-path check after
  editing so the camera never ends up inside the mesh.

Render-time values flow through React as an immutable snapshot
(`useStageSnapshot`); per-frame animation reads the live object directly in
`StageDirector`. Keep that split — putting per-frame values into state would
put the whole tree in the animation loop.

### Client JS census (updated)

`"use client"` now also appears in `components/cinema/`: `CinematicSequence`,
`PaintStage`, `capability.ts`, `useScrollStory.ts`. All of it is homepage-only
and all of the heavy half is behind a dynamic import. Every other route's eager
JS is unchanged.
