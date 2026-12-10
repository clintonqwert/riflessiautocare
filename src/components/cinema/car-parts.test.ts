import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { carPart, dressCar, prepareCar } from "./car-parts";

function piece(name: string, y: number) {
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name }));
  mesh.position.y = y;
  return mesh;
}

/** A body, a tyre, and a splitter that hangs lower than the tyre does. */
function fakeCar() {
  return new Group().add(piece("Carbon_R", 3), piece("Tire_01", 1), piece("Carbon_M", 0));
}

describe("carPart", () => {
  it.each([
    ["Carbon_R", "paint"],
    ["Window_tint", "glass"],
    ["Tire_01", "tyre"],
    ["BrakeLight", "brake"],
    ["BrakeDisc", "dark"],
    ["JANTE", "rim"],
    ["Something else", null],
  ])("reads %s as %s", (name, part) => {
    expect(carPart(name)).toBe(part);
  });
});

describe("prepareCar", () => {
  it("stands the car on its tyres, not its lowest trim", () => {
    const car = prepareCar(fakeCar());
    expect(car.box.min.y).toBe(-0.5);
    expect(car.contactY).toBe(0.5);
  });

  it("finds the same parts for a second mount, after the first was re-materialled", () => {
    const loaded = fakeCar();
    const first = prepareCar(loaded);
    const ours = new MeshStandardMaterial();
    dressCar(first, {
      paint: ours, glass: ours, tyre: ours, head: ours,
      brake: ours, signal: ours, rim: ours, dark: ours,
    });
    expect(first.parts[0].mesh.material).toBe(ours);

    const second = prepareCar(loaded);
    expect(second.parts.map((p) => p.part)).toEqual(["paint", "tyre", "dark"]);
    expect(second.contactY).toBe(first.contactY);
    expect(second.parts[0].mesh).not.toBe(first.parts[0].mesh);
    expect(second.parts[0].mesh.geometry).toBe(first.parts[0].mesh.geometry);
  });
});
