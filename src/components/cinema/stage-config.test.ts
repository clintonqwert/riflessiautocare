import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getCinemaActs } from "@/lib/content/cinema";
import {
  PHONE_OVERRIDES,
  posesFor,
  STAGE_DEFAULTS,
  stageDefaultsFor,
} from "./stage-config";
import { parseStageFile, serializeStageFile } from "./stage-file";
import { PHONE_QUERY, SIDEWAYS_QUERY } from "./stage-profile";

describe("stage profiles", () => {
  it("gives desktop the shipped defaults untouched", () => {
    expect(stageDefaultsFor("desktop")).toEqual(STAGE_DEFAULTS);
  });

  it("lays the phone overrides over the shared values", () => {
    const phone = stageDefaultsFor("phone");
    expect(phone.camera.fov).toBe(PHONE_OVERRIDES.camera?.fov);
    expect(phone.interaction).toEqual({
      ...STAGE_DEFAULTS.interaction,
      ...PHONE_OVERRIDES.interaction,
    });
    expect(phone.form).toEqual(STAGE_DEFAULTS.form);
  });

  it("never lets one profile's copy change the shipped values", () => {
    stageDefaultsFor("phone").camera.fov = 1;
    posesFor("phone")[0].position[0] = 999;
    expect(stageDefaultsFor("phone").camera.fov).not.toBe(1);
    expect(posesFor("phone")[0].position[0]).not.toBe(999);
  });

  it("reads each profile's own camera positions, in act order", () => {
    const acts = getCinemaActs();
    expect(posesFor("desktop").map((p) => p.position)).toEqual(
      acts.map((act) => act.pose.position),
    );
    expect(posesFor("phone").map((p) => p.position)).toEqual(
      acts.map((act) => act.phonePose.position),
    );
  });
});

describe("stage file", () => {
  const current = () => ({
    profile: "phone" as const,
    config: stageDefaultsFor("phone"),
    poses: posesFor("phone"),
  });

  it("survives a round trip", () => {
    const tuned = current();
    tuned.config.interaction.hold = 0.7;
    tuned.config.material.color = "#101010";
    tuned.poses[2].position = [1.5, -2, 30.25];
    const text = serializeStageFile("phone", tuned.config, tuned.poses);
    expect(parseStageFile(text, current())).toEqual({
      config: tuned.config,
      poses: tuned.poses,
    });
  });

  it("keeps the current value of a dial the file does not have", () => {
    const file = JSON.parse(
      serializeStageFile("phone", current().config, current().poses),
    );
    delete file.config.interaction.hold;
    file.config.camera.fov = "wide";
    const { config } = parseStageFile(JSON.stringify(file), current());
    expect(config).toEqual(current().config);
  });

  it("refuses a file it cannot use, and says why", () => {
    const desktop = serializeStageFile(
      "desktop",
      stageDefaultsFor("desktop"),
      posesFor("desktop"),
    );
    expect(() => parseStageFile("nope", current())).toThrow("not JSON");
    expect(() => parseStageFile("{}", current())).toThrow("not a stage tuner file");
    expect(() => parseStageFile(desktop, current())).toThrow("for desktop, not phone");

    const missing = JSON.parse(
      serializeStageFile("phone", current().config, current().poses.slice(1)),
    );
    expect(() => parseStageFile(JSON.stringify(missing), current())).toThrow(
      '"arrival"',
    );
  });
});

describe("the layout breakpoints", () => {
  it.each([
    ["car-room", PHONE_QUERY],
    ["sideways", SIDEWAYS_QUERY],
  ])("%s is the same for the layout as for the camera", (name, query) => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const start = css.indexOf(`@custom-variant ${name} {`);
    expect(start).toBeGreaterThan(-1);
    const variant = css.slice(start, css.indexOf("\n}\n", start));
    expect(variant).toContain(`@media ${query} {`);
  });
});
