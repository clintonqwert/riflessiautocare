# Tuning the homepage 3D stage

Every value lives in `src/components/cinema/stage-config.ts` as
`STAGE_DEFAULTS`. In development a control panel lets you drag them live.

## Using the panel

```bash
npm run dev            # then open http://localhost:3000
```

The panel appears bottom-right. Drag, then **Copy values** and paste the result
over `STAGE_DEFAULTS`. **Reset** restores the shipped values.

**Any fixed overlay on this page needs `data-lenis-prevent`.** Lenis hijacks
wheel events for the whole document, so without it a scrollable panel does
nothing and the page scrolls underneath instead. The tuner carries it; so must
anything similar added later.

Sections collapse — the full panel is nearly three screens tall, and a session
usually lives in one or two groups.

**If the panel does not appear**, the 3D stage is not active — the panel is
only useful alongside it. `capability.ts` requires all of:

- `prefers-reduced-motion` not set
- ≥ 4 CPU cores, and ≥ 4 GB device memory where the browser reports it
- data saver off, and WebGL available

Check your OS "reduce motion" setting first.

### Tuning the phone version

Phones have their own camera positions and scroll feel. Use a wide window and
press **Phone** at the top of the panel: the homepage opens in a phone-sized
frame (390 × 745, an iPhone in Safari without its toolbar) and the same sliders
now drive the stage inside it. Move the mouse over the frame to steer the light
and scroll it like a page. **Desktop** switches back; both sessions are kept
until the page reloads.

1. Pick an act, press **Jump**, and frame the car in the lower half, between
   the copy and the booking bar.
2. Set **Act hold**, **Light swing** and **Field of view** to taste.
3. Press **Download phone JSON**. The file is `stage-phone.json`; the button
   names whichever screen is showing.

**Reloading the page loses unsaved changes**, so download as you go. **Load
JSON** picks a saved file back up.

To ship a file, copy each entry in `poses` to that act's `phonePose` in
`cinema.ts`, and put only the `config` values that differ from `STAGE_DEFAULTS`
in `PHONE_OVERRIDES` (`stage-config.ts`). Everything else is shared with
desktop, so a later change to the paint or the lighting reaches both.

| Profile | Screens | Camera positions | Values |
| --- | --- | --- | --- |
| `phone` | below Tailwind's `md`, and upright tablets | `phonePose` | `STAGE_DEFAULTS` + `PHONE_OVERRIDES` |
| `desktop` | everything else, sideways phones and tablets included | `pose` | `STAGE_DEFAULTS` |

A screen narrower than its positions were composed for (`COMPOSED_ASPECT`) gets
a wider view rather than a cropped car (`fit-fov.ts`).

A **phone turned sideways** uses the desktop positions, fitted between the header
and the booking bar and moved to the right-hand edge (`sideways-view.ts`). There
is nothing to tune for it. To look at it, use the browser's device toolbar with a
phone in landscape; the panel itself is too big to use there. If the height of
the header or the booking bar changes, change it there too.

Each switch is written twice: for the camera in `stage-profile.ts` (`PHONE_QUERY`,
`SIDEWAYS_QUERY`) and for the layout in `globals.css` (`car-room`, `sideways`).
Change them together; a test fails if they differ.

The panel is compiled out of production builds — the import sits behind a
`process.env.NODE_ENV === "development"` branch that the bundler resolves at
build time. Verified by grepping the production chunks.

## What each dial does

### Body

The car is a licensed model, not generated geometry — see
**`STAGE-MODEL.md`** for provenance, licence, and how to replace it. Its shape
is therefore fixed; only its scale is tunable.

| Value | Range | Effect |
| --- | --- | --- |
| `length` | 3 – 12 | Overall length in scene units. The model auto-fits to this from its own bounds. |

> **Changing `length` reframes the whole sequence.** The camera poses in
> `cinema.ts` are composed for the shipped value; scale the car and every act
> is framed differently. Re-shoot before committing — see below.

### Seeing your changes

The scene can be screenshotted headlessly, which is how the camera poses were
composed. Chrome for Testing plus `puppeteer-core` driving `npm run dev`,
scrolling to a given progress, and capturing. This matters more than it sounds:
three procedural attempts at the car passed every numeric check and still
looked wrong, because geometry harnesses measure whether a mesh is *valid*, not
whether it looks good. Look at it.

### Scroll & camera — the choreography

The panel's first section edits the seven camera poses live. Pick an act, press
**Jump** to scroll the page to it, then frame it with the position, aim,
exposure and coating sliders. **Copy values** exports both the look block *and*
the poses block, since a design session almost always touches each.

Poses are content (`src/lib/content/cinema.ts`); the panel edits a mutable
working copy that `pose.ts` samples from. Production reads the content module
unchanged.

### Trim — everything that is not paint

Glass tint and opacity, rim colour and finish, tyre colour, lamp glow. These
exist because the model ships without textures: strip them and glass, rims and
lamps all arrive as flat placeholders. Glass opacity at 0 is invisible glass —
the exact bug that made the windshield look missing.

### Material — applies next frame

| Value | Range | Effect |
| --- | --- | --- |
| `color` | — | Base paint. Keep it dark; reflections do the work. Lifting it past ~`#2a2a30` starts looking grey rather than black. |
| `metalness` | 0 – 1 | Flake. ~0.6 reads as metallic paint, below 0.3 as solid colour. |
| `roughnessBare` | 0 – 1 | The surface at the top of the scroll, before correction. |
| `roughnessCoated` | 0 – 0.4 | The surface at the end, coated. Lower is sharper. |
| `envIntensityCoated` | 0.2 – 5 | **The main shine dial.** Reflection strength once coated. |

### Light — re-bakes the environment map

| Value | Range | Effect |
| --- | --- | --- |
| `key` | 0 – 20 | Overhead softbox, the main brightness. |
| `sweepLeft` / `sweepRight` | 0 – 15 | The long strips whose highlights travel across the form as the camera moves. Asymmetry between them is what makes it look lit rather than rendered. |
| `bronzeRim` | 0 – 15 | Brand accent rim. Raises separation from the backdrop. |
| `fill` | 0 – 4 | **Raising this flattens everything.** Keep low for contrast. |
| `keyColor` / `bronzeColor` | — | Warm key + bronze rim is the brand look. |

### Interaction — how the visitor plays with the scene

The light follows the cursor, and the camera rests on each act while its copy
is on screen so there is a still car to play the light across.

| Value | Range | Effect |
| --- | --- | --- |
| `lightYaw` | −90 – 90 | Degrees the light turns as the cursor crosses the screen. The highlights slide *along the bodywork* rather than straight across the screen, so which way feels right is a judgement by eye — negative reverses it. |
| `lightPitch` | −30 – 30 | Degrees it rises and falls with the cursor. Moving the cursor up raises the light, which also brightens the hood, so large values fight each act's exposure. |
| `lightEase` | 1 – 12 | How tightly the light tracks the cursor. Low trails it lazily; high follows it closely. |
| `hold` | 0 – 0.9 | Share of the scroll between two acts spent resting on each. 0 is the old continuous glide. Scroll to see a change. |

How it works, for whoever changes it next:

- **The light is the environment turning, not a light moving.** `StageDirector`
  rotates `scene.environmentRotation`, so every reflection on the paint and the
  plinth moves at once for the cost of one uniform. Moving a `Lightformer`
  instead would re-bake the cube map every frame. Yaw turns about the vertical;
  pitch tilts about the camera's own horizontal, so "up" stays up whichever side
  of the car an act is shot from.
- **The pointer is read on the window**, because the canvas sits behind the copy
  with `pointer-events: none` (`light-input.ts`). The tuner carries
  `data-light-ignore`, so reaching for a slider holds the light still. Fingers
  are read from touch events, because the browser cancels a touch *pointer* as
  soon as it starts scrolling the page.
- **A hold is a flat stretch in the scroll-to-pose mapping** (`holds.ts`), not a
  scroll lock. Each act's position is measured from the DOM on every
  ScrollTrigger refresh, because acts carrying a slot are taller than a screen.
- **Touch devices and the phone layout have no settle, and no Lenis.** Scrolling
  is the phone's own. Gliding the page after a flick would fight its momentum
  and the visitor's thumb, so the hold alone does the work there.
- **The settle only goes forward** (`settle.ts`, constants in
  `useScrollStory.ts`). When a wheel scroll stops within a quarter-screen *short*
  of an act, the page glides onto it. It never pulls a reader back past where
  they stopped. Lenis's own Snap plugin was tried first and rejected for that
  reason: "nearest act" drags a slow reader back to the act they are leaving,
  and it ignores touch entirely.
- **Only a wheel scroll Lenis is animating arms the settle** (`isScrolling ===
  "smooth"`), never the raw input event. Lenis reports every wheel and touch
  input as `virtual-scroll` — including a wheel up at the very top, a sideways
  swipe, or a tap, which move nothing. Arming on those left the settle waiting,
  and the next keyboard or scrollbar scroll glided. A `native` scroll, a key
  press or a pointer press disarms it, so keyboard, scrollbar and touch
  scrolling land exactly where they were sent.
- **The direction is remembered, not read at the end.** Lenis's default easing
  reaches 1 a few milliseconds before its animation completes, so its last frame
  can report `direction: 0`. Reading the direction then dropped roughly one stop
  in eight (more on 120 Hz screens).

### Camera & backdrop

| Value | Range | Effect |
| --- | --- | --- |
| `fov` | 18 – 70 | Low = telephoto, compressed, product-shot. High = wide, dramatic, more perspective distortion. |
| `backdrop.lift` | 40 – 100 | Percent of the centre pool mixed toward white. **Lower = brighter backdrop = more separation.** 100 removes the lift. |

## Starting points

Each block below overrides only the values listed — everything else stays at
its default.

**Showroom gloss** — wetter, higher contrast, the most "new car" of the set.

```
material.envIntensityCoated  3.4      material.roughnessCoated  0.02
material.metalness           0.72     light.key                 9
light.bronzeRim              6.5      light.fill                0.2
backdrop.lift                70
```

**Satin / stealth** — matte, understated, closer to a wrap than a coating.

```
material.roughnessBare  0.62    material.roughnessCoated  0.28
material.metalness      0.35    material.envIntensityCoated  1.1
light.key               7.5     light.fill                0.5
```

**Maximum contrast** — hard key, near-zero fill, bright backdrop.

```
light.key        11     light.sweepLeft   6      light.sweepRight  1.4
light.bronzeRim  7      light.fill        0.1
backdrop.lift    62     material.envIntensityCoated  3.0
```

**Bronze-forward** — leans into the brand accent rather than neutral white.

```
light.bronzeColor  "#d8b878"   light.bronzeRim  7.5
light.keyColor     "#fff4e2"   material.color   "#14110d"
```

## Camera choreography is separate

The seven scroll poses — where the camera sits for each act, plus its exposure
and finish values — live in `src/lib/content/cinema.ts`, not in the panel. They
are content, and changing them changes the story rather than the look. If you
edit them, re-run the camera-path check so the camera does not end up inside
the mesh (see `docs/maintenance/FRAMEWORK.md`).
