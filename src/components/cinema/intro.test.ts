import { describe, expect, it } from "vitest";
import {
  buildIntroScript,
  INTRO_FAILSAFE_MS,
  INTRO_MAX_MS,
  introOnHydration,
  introShouldLift,
  INTRO_ID,
  INTRO_MODE_ATTRIBUTE,
  INTRO_SEEN_KEY,
  introAllowed,
  type IntroSignals,
} from "./intro";

const fresh: IntroSignals = {
  reducedMotion: false,
  saveData: false,
  deviceMemory: 8,
  cores: 8,
  seen: false,
  hash: false,
  navigationType: "navigate",
};

/** Runs the inline script against a stubbed browser and reports what it did. */
function runScript(
  signals: IntroSignals,
  { storageThrows = false, dev = false, search = "" } = {},
): boolean {
  return runScriptFull(signals, { storageThrows, dev, search }).shown;
}

function runScriptFull(
  signals: IntroSignals,
  {
    storageThrows = false,
    dev = false,
    search = "",
    noConnection = false,
    noNavigationTiming = false,
  } = {},
): { shown: boolean; mode: string | undefined } {
  const attributes = new Map<string, string>([["hidden", ""]]);
  const el = {
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    removeAttribute: (name: string) => attributes.delete(name),
  };
  const browser = {
    document: { getElementById: (id: string) => (id === INTRO_ID ? el : null) },
    navigator: {
      connection: noConnection ? undefined : { saveData: signals.saveData },
      deviceMemory: signals.deviceMemory,
      hardwareConcurrency: signals.cores,
    },
    matchMedia: () => ({ matches: signals.reducedMotion }),
    location: { hash: signals.hash ? "#services" : "", search },
    performance: noNavigationTiming
      ? {}
      : {
          getEntriesByType: () =>
            signals.navigationType === undefined ? [] : [{ type: signals.navigationType }],
        },
    sessionStorage: {
      getItem: (key: string) => {
        if (storageThrows) throw new Error("blocked");
        return key === INTRO_SEEN_KEY && signals.seen ? "1" : null;
      },
    },
  };
  const names = Object.keys(browser);
  new Function(...names, buildIntroScript({ dev }))(
    ...names.map((name) => browser[name as keyof typeof browser]),
  );
  const shown = attributes.has("data-show");
  // Shown means unhidden too; hidden means untouched.
  expect(attributes.has("hidden")).toBe(!shown);
  return { shown, mode: attributes.get(INTRO_MODE_ATTRIBUTE) };
}

const cases: [string, Partial<IntroSignals>, boolean][] = [
  ["a fresh landing on a capable device", {}, true],
  ["a browser that reports no memory or cores (Safari)", { deviceMemory: undefined, cores: undefined }, true],
  ["a browser without navigation timing", { navigationType: undefined }, true],
  ["reduced motion", { reducedMotion: true }, false],
  ["data saver", { saveData: true }, false],
  ["too little memory", { deviceMemory: 2 }, false],
  ["too few cores", { cores: 2 }, false],
  ["exactly the minimum memory and cores", { deviceMemory: 4, cores: 4 }, true],
  ["one core short", { cores: 3 }, false],
  ["a second landing in the same visit", { seen: true }, false],
  ["a link to a section", { hash: true }, false],
  ["a reload", { navigationType: "reload" }, false],
  ["the back button", { navigationType: "back_forward" }, false],
];

describe("introAllowed", () => {
  it.each(cases)("%s", (_, change, expected) => {
    expect(introAllowed({ ...fresh, ...change })).toBe(expected);
  });
});

describe("the inline intro script", () => {
  it.each(cases)("agrees with introAllowed: %s", (_, change, expected) => {
    expect(runScript({ ...fresh, ...change })).toBe(expected);
  });

  it("works where the browser has no network hints (Safari, Firefox)", () => {
    expect(runScriptFull(fresh, { noConnection: true }).shown).toBe(true);
  });

  it("works where the browser has no navigation timing", () => {
    expect(runScriptFull(fresh, { noNavigationTiming: true }).shown).toBe(true);
  });

  it("leaves the curtain hidden when storage is blocked", () => {
    expect(runScript(fresh, { storageThrows: true })).toBe(false);
  });
});

describe("the development override", () => {
  const ruledOut: IntroSignals = { ...fresh, reducedMotion: true, seen: true, navigationType: "reload" };

  it("forces the intro with ?intro, whatever the checks say", () => {
    expect(runScriptFull(ruledOut, { dev: true, search: "?intro" })).toEqual({ shown: true, mode: "auto" });
  });

  it("holds it with ?intro=hold", () => {
    expect(runScriptFull(ruledOut, { dev: true, search: "?intro=hold" })).toEqual({ shown: true, mode: "hold" });
  });

  it("changes nothing without the parameter", () => {
    expect(runScriptFull(fresh, { dev: true })).toEqual({ shown: true, mode: undefined });
    expect(runScript(ruledOut, { dev: true })).toBe(false);
  });

  it("is not in the production script", () => {
    expect(runScript(ruledOut, { search: "?intro" })).toBe(false);
    expect(buildIntroScript()).not.toContain("URLSearchParams");
  });
});

describe("introOnHydration", () => {
  it("stays up when React arrives in time", () => {
    expect(introOnHydration(900)).toBe("up");
  });

  it("fades without taking scroll or focus once past the cap", () => {
    expect(introOnHydration(INTRO_MAX_MS)).toBe("closing");
    expect(introOnHydration(INTRO_FAILSAFE_MS - 1)).toBe("closing");
  });

  it("never brings back a curtain the CSS fail-safe has lifted", () => {
    expect(introOnHydration(INTRO_FAILSAFE_MS)).toBe("gone");
    expect(introOnHydration(9000)).toBe("gone");
  });
});

describe("introShouldLift", () => {
  const waiting = { carReady: false, noCar: false, readable: false, holding: false };

  it("waits for the car", () => {
    expect(introShouldLift({ ...waiting, readable: true })).toBe(false);
  });

  it("waits for the line to be read, even with the car ready", () => {
    expect(introShouldLift({ ...waiting, carReady: true })).toBe(false);
  });

  it("lifts once the car is ready and the line has been up long enough", () => {
    expect(introShouldLift({ ...waiting, carReady: true, readable: true })).toBe(true);
  });

  it("lifts at once when no car is coming", () => {
    expect(introShouldLift({ ...waiting, noCar: true })).toBe(true);
  });

  it("holds in development's hold mode", () => {
    expect(
      introShouldLift({ carReady: true, noCar: true, readable: true, holding: true }),
    ).toBe(false);
  });
});
