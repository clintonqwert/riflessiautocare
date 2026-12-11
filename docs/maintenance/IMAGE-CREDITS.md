# Image credits

The stock photographs still on the site, and where they came from.

## Status: six stock photos left

**The six images below are licensed stock, not Riflessi's own work.** They show
neither this bay nor its owner. The owner is keeping them for now (2026-12-11),
and replacing them is in `ai-context/06-backlog.md`.

Everything in `/gallery/` is the owner's own photography: the before/after pairs
since 2026-09-04, and the showcase photos, which stay (2026-12-11).

### Selection constraints, for whoever picks the next batch

Two rules were applied when choosing these, and they apply to real photography
too:

- **No indoor-facility imagery.** The vocabulary rule in
  `src/lib/content/site.ts` forbids claiming an indoor or controlled facility,
  and the `/about` copy says "outdoor detailing bay" in as many words. Three
  first-pass picks (a tiled detailing shop, a paint spray booth, a mechanic's
  workshop with lifts) were rejected for contradicting the copy beside them.
- **No third-party branding.** One rejected pick carried a large SWISSVAX sign,
  which reads as either a sponsor or a competitor's premises.

## Replacing them

Gallery photos have their own guide, `public/gallery/README.md`, and
`npm run optimise-assets` prepares them. **That script doesn't cover
`/images/`.** Strip the metadata from any photo going there before committing
it: phone photos can carry the GPS location of a home address.

### The mechanics

The paths are stable and semantic. **Replace the files in place and no code
changes are needed.** Aspect ratio is 4:3 throughout.

| Path | Displayed at | Recommended source size |
| --- | --- | --- |
| `/images/*.jpg` | ~570 px wide | 1600 × 1200 |

When a file is replaced with genuine photography:

1. Delete its row from the table below.
2. Remove the `credit` field from its entry in `src/lib/content/about.ts` if it
   has one (only the `/about` abstract frame does).
3. When the table is empty, delete this file and any stock credit left on the
   site.

## Attributions

All photographs are from [Unsplash](https://unsplash.com) under the
[Unsplash License](https://unsplash.com/license). Unsplash's API guidelines ask
that the download endpoint be triggered when a photo is used; that was done for
every image here at the time it was added.

| File | Photographer | Source |
| --- | --- | --- |
| `/images/polished-paint-reflection.jpg` | Quentin Martinez | [view](https://unsplash.com/photos/a-close-up-view-of-a-shiny-surface-V8H-K2032Kc) |
| `/images/about-bay.jpg` | Christian Tan | [view](https://unsplash.com/photos/a-black-car-parked-on-a-road-OP40j3_hO00) |
| `/images/about-craft.jpg` | Vitali Adutskevich | [view](https://unsplash.com/photos/a-man-using-a-car-B7hVEFTFUWs) |
| `/images/why-bay.jpg` | noe fornells | [view](https://unsplash.com/photos/two-cars-parked-in-front-of-a-garage-3ER5mAisgRo) |
| `/images/why-single-vehicle.jpg` | Tuomas Nylund | [view](https://unsplash.com/photos/silver-coupe-inside-building-VNAQPOkc5Yg) |
| `/images/why-craftsman.jpg` | Erik Mclean | [view](https://unsplash.com/photos/white-porsche-911-parked-near-white-house-u7B2HTbzVko) |
