import { describe, expect, it } from "vitest";
import {
  buildIntroScript,
  INTRO_ID,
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
function runScript(signals: IntroSignals, { storageThrows = false } = {}): boolean {
  const attributes = new Set<string>(["hidden"]);
  const el = {
    setAttribute: (name: string) => attributes.add(name),
    removeAttribute: (name: string) => attributes.delete(name),
  };
  const browser = {
    document: { getElementById: (id: string) => (id === INTRO_ID ? el : null) },
    navigator: {
      connection: { saveData: signals.saveData },
      deviceMemory: signals.deviceMemory,
      hardwareConcurrency: signals.cores,
    },
    matchMedia: () => ({ matches: signals.reducedMotion }),
    location: { hash: signals.hash ? "#services" : "" },
    performance: {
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
  new Function(...names, buildIntroScript())(
    ...names.map((name) => browser[name as keyof typeof browser]),
  );
  const shown = attributes.has("data-show");
  // Shown means unhidden too; hidden means untouched.
  expect(attributes.has("hidden")).toBe(!shown);
  return shown;
}

const cases: [string, Partial<IntroSignals>, boolean][] = [
  ["a fresh landing on a capable device", {}, true],
  ["a browser that reports no memory or cores (Safari)", { deviceMemory: undefined, cores: undefined }, true],
  ["a browser without navigation timing", { navigationType: undefined }, true],
  ["reduced motion", { reducedMotion: true }, false],
  ["data saver", { saveData: true }, false],
  ["too little memory", { deviceMemory: 2 }, false],
  ["too few cores", { cores: 2 }, false],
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

  it("leaves the curtain hidden when storage is blocked", () => {
    expect(runScript(fresh, { storageThrows: true })).toBe(false);
  });
});
