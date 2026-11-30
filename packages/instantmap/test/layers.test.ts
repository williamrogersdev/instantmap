import { describe, expect, test } from "bun:test";
import { overlayTransform, pixelsPerMetre, shapesMarkup } from "../src/layers.ts";
import { paddedCenter } from "../src/fit.ts";
import { mercatorX, mercatorY, TILE_SIZE } from "../src/cluster.ts";

const project = (lng: number, lat: number): [number, number] => [lng * 10, lat * 10];

describe("shapesMarkup", () => {
  test("draws a line through every point in order", () => {
    const markup = shapesMarkup([{ type: "line", coordinates: [[1, 2], [3, 4], [5, 6]], color: "red", width: 3 }], project, 4);
    expect(markup).toContain('d="M10 20L30 40L50 60"');
    expect(markup).toContain("stroke:red;stroke-width:3;stroke-opacity:1");
    expect(markup).toContain("stroke-linecap:round");
  });

  test("scales dashes by the stroke width and squares their ends", () => {
    const markup = shapesMarkup([{ type: "line", coordinates: [[0, 0], [1, 1]], width: 2.5, dash: [2, 1.4] }], project, 4);
    expect(markup).toContain("stroke-dasharray:5 3.5");
    expect(markup).toContain("stroke-linecap:butt");
  });

  test("leaves out a line with one point and a circle with no radius", () => {
    expect(shapesMarkup([{ type: "line", coordinates: [[0, 0]] }, { type: "circle", center: [0, 0], radius: 0 }], project, 4)).toBe("");
  });

  test("sizes a circle in metres at its latitude", () => {
    const zoom = 10;
    const markup = shapesMarkup([{ type: "circle", center: [-84, 35], radius: 16093, fill: "var(--brand)", fillOpacity: 0.1, color: "var(--brand)", width: 1.5 }], project, zoom);
    const radius = Math.round(16093 * pixelsPerMetre(35, zoom) * 10) / 10;
    expect(markup).toContain(`r="${radius}"`);
    expect(markup).toContain("fill:var(--brand);fill-opacity:0.1");
    expect(pixelsPerMetre(60, zoom)).toBeCloseTo(pixelsPerMetre(0, zoom) * 2, 6);
  });

  test("a circle without a colour has no outline", () => {
    expect(shapesMarkup([{ type: "circle", center: [0, 0], radius: 1000, fill: "blue" }], project, 8)).toContain("stroke:none");
  });

  test("escapes colours so they cannot break out of the attribute", () => {
    const markup = shapesMarkup([{ type: "line", coordinates: [[0, 0], [1, 1]], color: '"/><script>' }], project, 4);
    expect(markup).not.toContain("<script>");
  });
});

describe("overlayTransform", () => {
  test("puts the anchor on the point", () => {
    expect(overlayTransform(10.4, 20.6, "bottom")).toBe("translate(10px,21px) translate(-50%,-100%)");
    expect(overlayTransform(0, 0, null)).toBe("translate(0px,0px) translate(-50%,-50%)");
    expect(overlayTransform(0, 0, "nowhere")).toBe("translate(0px,0px) translate(-50%,-50%)");
  });
});

describe("paddedCenter", () => {
  test("puts the point in the middle of the area the padding leaves clear", () => {
    const zoom = 6;
    const size = { width: 1200, height: 800 };
    const padding = { left: 400, top: 64, right: 24, bottom: 24 };
    const target: [number, number] = [-84, 35];
    const center = paddedCenter(target, zoom, padding);
    const world = TILE_SIZE * 2 ** zoom;
    const x = size.width / 2 + (mercatorX(target[0]) - mercatorX(center[0])) * world;
    const y = size.height / 2 + (mercatorY(target[1]) - mercatorY(center[1])) * world;
    expect(x).toBeCloseTo((padding.left + size.width - padding.right) / 2, 6);
    expect(y).toBeCloseTo((padding.top + size.height - padding.bottom) / 2, 6);
  });

  test("an even padding moves nothing", () => {
    expect(paddedCenter([1, 2], 5, 40)).toEqual([1, 2]);
    expect(paddedCenter([1, 2], 5)).toEqual([1, 2]);
  });
});
