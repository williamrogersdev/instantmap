import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { beforeAll, expect, test } from "bun:test";
import type { InstantMapElement } from "../src/index.ts";

beforeAll(async () => {
  if (typeof document === "undefined") GlobalRegistrator.register();
  const { defineInstantMap } = await import("../src/index.ts");
  defineInstantMap();
});

const posterSrc = (center: string, zoom: number): string => `https://tiles.example/static?center=${center}&zoom=${zoom}&size=800x600`;

function staticMap(alt: string): { map: InstantMapElement; poster: HTMLImageElement } {
  const map = document.createElement("instant-map") as InstantMapElement;
  map.setAttribute("load", "none");
  map.setAttribute("center", "-95.36,29.76");
  map.setAttribute("zoom", "9");
  const poster = document.createElement("img");
  poster.alt = alt;
  poster.src = posterSrc("-95.36,29.76", 9);
  map.append(poster);
  document.body.append(map);
  return { map, poster };
}

test("a map that never goes live shows a new picture at its own camera, not scaled", async () => {
  const { map, poster } = staticMap("Route from Houston to Atlanta");
  await Promise.resolve();
  poster.src = posterSrc("-89.4,31.8", 6);
  map.setAttribute("center", "-89.4,31.8");
  map.setAttribute("zoom", "6");
  poster.dispatchEvent(new Event("load"));
  expect(poster.style.transform).toBe("");
  map.remove();
});

test("a map that never goes live is an image named by its picture's alt", async () => {
  const { map } = staticMap("Route from Houston to Atlanta");
  await Promise.resolve();
  expect(map.getAttribute("aria-label")).toBe("Route from Houston to Atlanta");
  expect(map.getAttribute("role")).toBe("img");
  expect(map.hasAttribute("aria-roledescription")).toBe(false);
  expect(map.tabIndex).toBe(-1);
  map.remove();
});

test("a map that goes live keeps its application role", async () => {
  const map = document.createElement("instant-map") as InstantMapElement;
  map.setAttribute("aria-label", "Listings near you");
  document.body.append(map);
  await Promise.resolve();
  expect(map.getAttribute("role")).toBe("application");
  expect(map.getAttribute("aria-label")).toBe("Listings near you");
  expect(map.tabIndex).toBe(0);
  map.remove();
});

test("a failed poster settles whenIdle without loading the engine", async () => {
  const { map, poster } = staticMap("Offline map");
  await Promise.resolve();
  Object.defineProperty(poster, "complete", { value: false });
  const idle = map.whenIdle();
  poster.dispatchEvent(new Event("error"));
  await idle;
  expect(map.hasAttribute("interactive")).toBe(false);
  map.remove();
});

test("the same gesture retries a failed engine import without an unhandled rejection", async () => {
  const { InstantMapElement } = await import("../src/index.ts");
  const original = InstantMapElement.loadEngine;
  const map = document.createElement("instant-map") as InstantMapElement;
  const poster = document.createElement("img");
  map.append(poster);
  let attempts = 0;
  InstantMapElement.loadEngine = async () => {
    attempts++;
    throw new Error("offline");
  };
  try {
    document.body.append(map);
    await Promise.resolve();
    for (let attempt = 1; attempt <= 2; attempt++) {
      map.dispatchEvent(new Event("focus"));
      await expect(map.whenIdle()).rejects.toThrow("offline");
      expect(attempts).toBe(attempt);
    }
  } finally {
    map.remove();
    InstantMapElement.loadEngine = original;
  }
});
