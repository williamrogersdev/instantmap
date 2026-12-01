"use client";

import { type CSSProperties, forwardRef, type ReactNode, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { defineInstantMap, type InstantMapElement } from "./index.ts";
import { PLACES_LABEL, placeItemsHtml } from "./places.ts";
import { posterSources } from "./static-url.ts";
import type { Camera, CardImages, CardOptions, Cluster, Detail, LngLat, LoadMode, Marker, OverlayAnchor, ScrollZoom, Shape, Theme } from "./types.ts";

export interface InstantMapProps<Data = unknown> {
  center: LngLat;
  zoom: number;
  markers?: readonly Marker<Data>[];
  /** Lines and circles drawn over the map, under the markers. */
  shapes?: readonly Shape[];
  theme?: Theme;
  colors?: Partial<Record<string, string>>;
  cluster?: number | false;
  selected?: string | number | null;
  src?: string;
  load?: LoadMode;
  scrollZoom?: ScrollZoom;
  /** Picture density on dense screens. Default "auto": 1x on a slow connection or when the visitor saves data. */
  detail?: Detail;
  /** Options for the built-in card: layout, link text, link target. */
  card?: CardOptions;
  /** When card images are fetched ahead of a click. Default "visible". */
  cardImages?: CardImages;
  posterWidth?: number;
  posterHeight?: number;
  alt?: string;
  /**
   * A hidden list of the places in the first picture, rendered with the page so crawlers, screen readers and AI agents
   * can read them before any script runs. The live map keeps it current. Default true; `false` leaves it out.
   */
  places?: boolean | { label?: string; limit?: number };
  /** Offer the map's tools (describe, find, show) to the browser's AI agent through WebMCP. A string is the tool-name prefix. */
  agentTools?: boolean | string;
  /** What the markers are, in the agent tools' descriptions: "listings", "stores". */
  agentNoun?: string;
  className?: string;
  style?: CSSProperties;
  /** `<MapOverlay>` elements: your own components pinned to places on the map. */
  children?: ReactNode;
  renderPopup?: ((marker: Marker<Data>) => ReactNode) | null;
  onMarkerClick?: (marker: Marker<Data>, event: CustomEvent) => void;
  onMarkerEnter?: (marker: Marker<Data>) => void;
  onMarkerLeave?: (marker: Marker<Data>) => void;
  onClusterClick?: (cluster: Cluster<Data>, event: CustomEvent) => void;
  onSelect?: (marker: Marker<Data> | null) => void;
  onMove?: (camera: Camera) => void;
  onMoveEnd?: (camera: Camera) => void;
  onInteractive?: () => void;
}

export type InstantMapHandle<Data = unknown> = InstantMapElement<Data>;

const EVENTS = {
  markerclick: (props: InstantMapProps<any>, event: CustomEvent) => props.onMarkerClick?.(event.detail.marker, event),
  markerenter: (props: InstantMapProps<any>, event: CustomEvent) => props.onMarkerEnter?.(event.detail.marker),
  markerleave: (props: InstantMapProps<any>, event: CustomEvent) => props.onMarkerLeave?.(event.detail.marker),
  clusterclick: (props: InstantMapProps<any>, event: CustomEvent) => props.onClusterClick?.(event.detail.cluster, event),
  select: (props: InstantMapProps<any>, event: CustomEvent) => props.onSelect?.(event.detail.marker),
  move: (props: InstantMapProps<any>, event: CustomEvent) => props.onMove?.(event.detail),
  moveend: (props: InstantMapProps<any>, event: CustomEvent) => props.onMoveEnd?.(event.detail),
  interactive: (props: InstantMapProps<any>) => props.onInteractive?.(),
} as const;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "instant-map": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        center?: string;
        zoom?: number | string;
        theme?: string;
        src?: string;
        load?: string;
        "scroll-zoom"?: string;
        detail?: string;
        cluster?: string;
        "card-images"?: string;
        "agent-tools"?: string;
        "agent-noun"?: string;
        class?: string;
      };
    }
  }
}

function InstantMapInner<Data>(props: InstantMapProps<Data>, ref: React.ForwardedRef<InstantMapHandle<Data>>) {
  const element = useRef<InstantMapElement<Data>>(null);
  const latest = useRef(props);
  latest.current = props;
  const [popup, setPopup] = useState<{ host: HTMLElement; marker: Marker<Data> } | null>(null);

  useImperativeHandle(ref, () => element.current!, []);

  useEffect(() => {
    defineInstantMap();
    const node = element.current;
    if (!node) return;
    const listeners = Object.entries(EVENTS).map(([type, handler]) => {
      const listener = (event: Event) => handler(latest.current as InstantMapProps<any>, event as CustomEvent);
      node.addEventListener(type, listener);
      return () => node.removeEventListener(type, listener);
    });
    return () => listeners.forEach((remove) => remove());
  }, []);

  useEffect(() => {
    const node = element.current;
    if (node) node.markers = (props.markers ?? []) as Marker<Data>[];
  }, [props.markers]);

  useEffect(() => {
    const node = element.current;
    if (node) node.colors = props.colors ?? {};
  }, [props.colors]);

  useEffect(() => {
    const node = element.current;
    if (node && (props.shapes?.length || node.shapes.length)) node.shapes = props.shapes ?? [];
  }, [props.shapes]);

  useEffect(() => {
    const node = element.current;
    if (node) node.card = props.card ?? {};
  }, [props.card]);

  useEffect(() => {
    const node = element.current;
    if (node && props.selected !== undefined) node.select(props.selected);
  }, [props.selected]);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const render = props.renderPopup;
    if (render === null) {
      node.popup = null;
      return;
    }
    if (!render) return;
    node.popup = (marker) => {
      const host = document.createElement("div");
      setPopup({ host, marker });
      return host;
    };
    const clear = (event: Event) => {
      if (!(event as CustomEvent).detail?.marker) setPopup(null);
    };
    node.addEventListener("select", clear as EventListener);
    return () => node.removeEventListener("select", clear as EventListener);
  }, [props.renderPopup]);

  const width = props.posterWidth ?? 1280;
  const height = props.posterHeight ?? 720;
  // Building the address clusters every marker, so it is only redone when something it depends on changes.
  const poster = useMemo(
    () =>
      posterSources(
        {
          ...(props.src ? { src: props.src } : {}),
          center: props.center,
          zoom: props.zoom,
          width,
          height,
          ...(props.theme ? { theme: props.theme } : {}),
          ...(props.colors ? { colors: props.colors } : {}),
          ...(props.markers ? { markers: props.markers } : {}),
          ...(props.cluster !== undefined ? { cluster: props.cluster } : {}),
        },
        props.detail,
      ),
    [props.src, props.center[0], props.center[1], props.zoom, width, height, props.theme, props.colors, props.markers, props.cluster, props.detail],
  );

  const places = props.places ?? true;
  const placeItems = useMemo(
    () =>
      places === false || !props.markers?.length
        ? null
        : placeItemsHtml({ center: props.center, zoom: props.zoom, width, height, markers: props.markers, ...(props.cluster !== undefined ? { cluster: props.cluster } : {}) }, typeof places === "object" ? places.limit : undefined),
    [places, props.center[0], props.center[1], props.zoom, width, height, props.markers, props.cluster],
  );

  return (
    <instant-map
      ref={element as React.Ref<HTMLElement>}
      center={`${props.center[0]},${props.center[1]}`}
      zoom={props.zoom}
      theme={props.theme}
      src={props.src}
      load={props.load}
      scroll-zoom={props.scrollZoom}
      detail={props.detail}
      cluster={props.cluster === false ? "off" : props.cluster === undefined ? undefined : String(props.cluster)}
      card-images={props.cardImages}
      agent-tools={props.agentTools === undefined || props.agentTools === false ? undefined : props.agentTools === true ? "" : props.agentTools}
      agent-noun={props.agentNoun}
      aria-label={props.alt}
      class={props.className}
      style={{ display: "block", position: "relative", ...props.style }}
      suppressHydrationWarning
    >
      <img src={poster.src} srcSet={poster.srcset} alt={props.alt ?? "Map"} width={width} height={height} decoding="async" fetchPriority="high" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      {placeItems === null ? null : (
        // The live map rewrites this list as it moves, so React sets it once and leaves its children alone.
        <ul data-im-places="" aria-label={typeof places === "object" && places.label ? places.label : PLACES_LABEL} dangerouslySetInnerHTML={{ __html: placeItems }} suppressHydrationWarning />
      )}
      {props.children}
      {popup && props.renderPopup ? createPortal(props.renderPopup(popup.marker), popup.host) : null}
    </instant-map>
  );
}

export const InstantMap = forwardRef(InstantMapInner) as <Data = unknown>(
  props: InstantMapProps<Data> & { ref?: React.Ref<InstantMapHandle<Data>> },
) => ReturnType<typeof InstantMapInner>;

export interface MapOverlayProps {
  lng: number;
  lat: number;
  /** Which point of the overlay sits on the place. Default "center"; "bottom" for a pin. */
  anchor?: OverlayAnchor;
  /**
   * Let the overlay take clicks, hovers and focus. Without it, presses fall through to the map so a drag that starts
   * on the overlay still pans. Presses on an interactive overlay never pan the map.
   */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * Your own component pinned to a place: a pin, a badge, a card. Put it inside `<InstantMap>`. It is positioned over
 * the first image and follows the live map as it moves; it is hidden until it has been placed.
 */
export function MapOverlay({ lng, lat, anchor, interactive, className, style, children }: MapOverlayProps) {
  return (
    <div slot="overlay" data-lng={lng} data-lat={lat} data-anchor={anchor} data-interactive={interactive ? "" : undefined} className={className} style={style}>
      {children}
    </div>
  );
}
