import { Box3, type Material, type Mesh, type Object3D } from "three";

/** Which of our materials a piece of the car wears. */
export type CarPart =
  | "paint"
  | "glass"
  | "tyre"
  | "head"
  | "brake"
  | "signal"
  | "rim"
  | "dark";

/**
 * Material-name patterns, matched in order. Marketplace models name things
 * inconsistently — one calls the body "Paint 1 Carmine", another "Carbon_R",
 * another "Body_Colour" on a 31-vertex offcut — so these cover the naming
 * conventions of the assets that have actually been through here.
 *
 * `prepare-car-model.mjs` reports which materials it found; if a new asset's
 * body is not detected, add its name here and to PAINT in that script.
 *
 * Order matters: tyres before rims, since "tire" can co-occur with metal
 * naming, and lamps before the catch-all dark trim.
 */
const PART_PATTERNS: readonly (readonly [CarPart, RegExp])[] = [
  ["paint", /^Paint|^Carbon_R$|body.*colou?r|carpaint/i],
  ["glass", /glass|window|^GLS/i],
  ["tyre", /tire|tyre|^pneu/i],
  ["head", /headlight|LIGT_BLC/i],
  ["brake", /brakelight|LIGT_RED/i],
  ["signal", /signallight/i],
  ["rim", /^Rim|JANTE|chrome|Metal_C|mirror|miror/i],
  [
    "dark",
    /mechanical|brake|disc|interior|license|plastique|^PLAS|DTL_FER|Carbon_M/i,
  ],
];

/** The part a material name belongs to, or `null` to leave it as it came. */
export function carPart(materialName: string): CarPart | null {
  return PART_PATTERNS.find(([, pattern]) => pattern.test(materialName))?.[0] ?? null;
}

export interface PreparedCar {
  /** This mount's own copy of the model. Geometry is shared with the original. */
  model: Object3D;
  /** Every mesh we re-material, worked out while its original name is intact. */
  parts: { mesh: Mesh; part: CarPart }[];
  /** Bounds of the whole car, in the model's own units. */
  box: Box3;
  /**
   * Where the car actually touches the ground — the underside of the tyres,
   * not the bottom of the bounding box.
   *
   * A car's lowest geometry is rarely its contact patch: splitters, diffusers,
   * exhausts and modelled underbody all hang below the tread. On this asset the
   * box bottom sits 0.38 local units under the tyres — 1.11 scene units once
   * fitted — which left the car hovering that far above its own platform.
   */
  contactY: number;
}

/**
 * Takes a fresh copy of the loaded model and works out what is what.
 *
 * A copy, because the loader hands every mount the same cached scene and our
 * materials have no names: dressing the original once would leave the next
 * mount — back from another page, or rebuilt after a lost WebGL context —
 * unable to tell its paint from its tyres.
 */
export function prepareCar(scene: Object3D): PreparedCar {
  const model = scene.clone(true);
  const parts: PreparedCar["parts"] = [];
  const tyres = new Box3();
  const box = new Box3().setFromObject(model);

  model.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const part = carPart(material?.name ?? "");
    if (!part) return;
    parts.push({ mesh, part });
    if (part === "tyre") tyres.expandByObject(mesh);
  });

  return { model, parts, box, contactY: tyres.isEmpty() ? box.min.y : tyres.min.y };
}

/** Puts our materials on a prepared car. Safe to repeat as they change. */
export function dressCar(
  { parts }: PreparedCar,
  materials: Record<CarPart, Material>,
): void {
  for (const { mesh, part } of parts) mesh.material = materials[part];
}
