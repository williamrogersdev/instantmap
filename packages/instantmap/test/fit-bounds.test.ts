import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { beforeAll, expect, test } from "bun:test";
import { mercatorX, mercatorY, TILE_SIZE } from "../src/cluster.ts";
import { paddedCenter } from "../src/fit.ts";
import type { CameraOptions, InstantMapElement } from "../src/index.ts";

beforeAll(async () => {
  if (typeof document === "undefined") GlobalRegistrator.register();
  const { defineInstantMap } = await import("../src/index.ts");
  defineInstantMap();
});

test("fitBounds lands the bounds inside uneven padding", async () => {
  const map = document.createElement("instant-map") as InstantMapElement;
  map.setAttribute("load", "none");
  Object.defineProperty(map, "clientWidth", { value: 800 });
  Object.defineProperty(map, "clientHeight", { value: 600 });
  document.body.append(map);
  let flown: CameraOptions | undefined;
  map.flyTo = (options) => {
    flown = options;
    return Promise.resolve();
  };
  const bounds = [-122.5, 37.7, -122.3, 37.85] as const;
  const padding = { top: 80, right: 20, bottom: 40, left: 150 };
  await map.fitBounds([...bounds], { padding });
  const camera = flown!;
  const center = paddedCenter(camera.center!, camera.zoom!, camera.padding);
  const world = TILE_SIZE * 2 ** camera.zoom!;
  const x = (lng: number): number => 400 + (mercatorX(lng) - mercatorX(center[0])) * world;
  const y = (lat: number): number => 300 + (mercatorY(lat) - mercatorY(center[1])) * world;
  expect(x(bounds[0])).toBeGreaterThanOrEqual(padding.left - 1e-6);
  expect(x(bounds[2])).toBeLessThanOrEqual(800 - padding.right + 1e-6);
  expect(y(bounds[3])).toBeGreaterThanOrEqual(padding.top - 1e-6);
  expect(y(bounds[1])).toBeLessThanOrEqual(600 - padding.bottom + 1e-6);
  map.remove();
});
