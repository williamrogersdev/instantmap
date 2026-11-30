import { TILE_SIZE } from "./cluster.ts";
import type { CircleShape, LineShape, Shape, ShapeStyle } from "./types.ts";

// Lines, circles and overlays: what a page draws over the map besides markers. The element fetches this file only
// when a page sets `shapes` or slots an overlay in, so maps without them never pay for it. Everything here is
// positioned with the element's own camera, so it lines up over the first image as well as the live map.

const EQUATOR_METRES = 40075016.686;

const ANCHORS: Record<string, string> = {
  center: "-50%,-50%",
  top: "-50%,0",
  bottom: "-50%,-100%",
  left: "0,-50%",
  right: "-100%,-50%",
  "top-left": "0,0",
  "top-right": "-100%,0",
  "bottom-left": "0,-100%",
  "bottom-right": "-100%,-100%",
};

type Project = (lng: number, lat: number) => [x: number, y: number];

export interface LayerHost extends HTMLElement {
  readonly shapes: readonly Shape[];
  readonly camera: { zoom: number };
  project: Project;
}

const attribute = (value: string): string => value.replace(/[&"<>]/g, (character) => `&#${character.charCodeAt(0)};`);

const round = (value: number): number => Math.round(value * 10) / 10;

function strokeStyle(shape: ShapeStyle, fallbackColor: string | undefined): string {
  const color = shape.color ?? fallbackColor;
  if (!color) return "stroke:none";
  const width = shape.width ?? 2;
  const dash = shape.dash?.length ? `;stroke-dasharray:${shape.dash.map((length) => round(length * width)).join(" ")}` : "";
  return `stroke:${color};stroke-width:${width};stroke-opacity:${shape.opacity ?? 1}${dash}`;
}

function lineMarkup(shape: LineShape, project: Project): string {
  if (shape.coordinates.length < 2) return "";
  const path = shape.coordinates.map(([lng, lat], index) => {
    const [x, y] = project(lng, lat);
    return `${index ? "L" : "M"}${round(x)} ${round(y)}`;
  });
  const cap = shape.dash?.length ? "butt" : "round";
  return `<path d="${path.join("")}" style="${attribute(`fill:none;stroke-linecap:${cap};stroke-linejoin:round;${strokeStyle(shape, "currentColor")}`)}"/>`;
}

/** Pixels per metre at a latitude and zoom, for a world `TILE_SIZE * 2 ** zoom` pixels wide. */
export function pixelsPerMetre(lat: number, zoom: number): number {
  return (TILE_SIZE * 2 ** zoom) / (EQUATOR_METRES * Math.cos((lat * Math.PI) / 180));
}

function circleMarkup(shape: CircleShape, project: Project, zoom: number): string {
  const [x, y] = project(shape.center[0], shape.center[1]);
  const radius = shape.radius * pixelsPerMetre(shape.center[1], zoom);
  if (!(radius > 0)) return "";
  const fill = shape.fill ? `fill:${shape.fill};fill-opacity:${shape.fillOpacity ?? 1}` : "fill:none";
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" style="${attribute(`${fill};${strokeStyle(shape, undefined)}`)}"/>`;
}

/** The SVG for a list of shapes at the current camera, in drawing order. */
export function shapesMarkup(shapes: readonly Shape[], project: Project, zoom: number): string {
  return shapes.map((shape) => (shape.type === "line" ? lineMarkup(shape, project) : shape.type === "circle" ? circleMarkup(shape, project, zoom) : "")).join("");
}

/** The transform that puts an overlay's anchor on the point at (x, y). */
export function overlayTransform(x: number, y: number, anchor: string | null): string {
  return `translate(${Math.round(x)}px,${Math.round(y)}px) translate(${ANCHORS[anchor ?? ""] ?? ANCHORS.center})`;
}

export class Layers {
  #host: LayerHost;
  #svg: SVGSVGElement;
  #markup = "";
  #frame = 0;

  constructor(host: LayerHost, viewport: HTMLElement) {
    this.#host = host;
    this.#svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.#svg.setAttribute("class", "shapes");
    this.#svg.setAttribute("aria-hidden", "true");
    this.#svg.setAttribute("style", "position:absolute;inset:0;width:100%;height:100%;z-index:3;overflow:visible;pointer-events:none");
    const style = document.createElement("style");
    style.textContent = "::slotted([slot=overlay]){position:absolute;left:0;top:0;z-index:5;pointer-events:none}::slotted([slot=overlay][data-interactive]){pointer-events:auto}";
    viewport.append(style, this.#svg);
    const schedule = (): void => {
      this.#frame ||= requestAnimationFrame(() => {
        this.#frame = 0;
        this.draw();
      });
    };
    new MutationObserver(schedule).observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-lng", "data-lat", "data-anchor", "slot"] });
    new ResizeObserver(schedule).observe(host);
  }

  draw(): void {
    const host = this.#host;
    const project = host.project.bind(host);
    const markup = shapesMarkup(host.shapes, project, host.camera.zoom);
    if (markup !== this.#markup) this.#svg.innerHTML = this.#markup = markup;
    for (const overlay of host.querySelectorAll<HTMLElement>(":scope > [slot=overlay]")) {
      const lng = Number(overlay.dataset.lng);
      const lat = Number(overlay.dataset.lat);
      if (overlay.dataset.lng === undefined || overlay.dataset.lat === undefined || !Number.isFinite(lng) || !Number.isFinite(lat)) {
        overlay.removeAttribute("data-placed");
        continue;
      }
      const [x, y] = project(lng, lat);
      overlay.style.transform = overlayTransform(x, y, overlay.dataset.anchor ?? null);
      if (!overlay.hasAttribute("data-placed")) overlay.setAttribute("data-placed", "");
    }
  }
}
