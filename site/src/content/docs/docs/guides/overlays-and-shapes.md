---
title: Overlays, lines and circles
description: Pin your own components to places, and draw routes and radiuses over the map.
sidebar:
  order: 3
---

Markers are drawn by the map, so thousands stay fast. When a place needs your own component (a pin with an icon, a badge with a count, a card that stays open, a button), pin it as an **overlay**. To draw a route or a radius, give the map **shapes**.

Both line up over the first image as well as the live map, and both work with `load="none"`, so a small static map can carry a pin and a route without loading the engine. The code that draws them is fetched only by a page that uses them (about 1.4 KB gzipped).

## Overlays

Any child of `<instant-map>` with `slot="overlay"` and a `data-lng` and `data-lat` is moved to that place and follows the map as it pans and zooms. It stays hidden until it has been placed.

```html
<instant-map center="-84.39,33.75" zoom="9">
  <div slot="overlay" data-lng="-84.39" data-lat="33.75" data-anchor="bottom" class="pin">Warehouse</div>
  <button slot="overlay" data-lng="-84.2" data-lat="33.9" data-interactive>12 vendors</button>
</instant-map>
```

| Attribute | Notes |
| --- | --- |
| `data-lng`, `data-lat` | The place. Change them and the overlay moves. |
| `data-anchor` | Which point of the overlay sits on the place: `center` (default), `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`. A pin uses `bottom`. |
| `data-interactive` | The overlay takes clicks, hovers and focus. Without it, presses fall through to the map, so a drag that starts on the overlay still pans. Presses on an interactive overlay never pan the map. |

Stack overlays with `z-index` on the overlay itself. They sit above the map's own markers and below its card and controls.

In React, use `<MapOverlay>`:

```tsx
import { InstantMap, MapOverlay } from "instantmap-js/react";

<InstantMap center={[-84.39, 33.75]} zoom={9} style={{ height: 480 }}>
  {vendors.map((vendor) => (
    <MapOverlay key={vendor.id} lng={vendor.lng} lat={vendor.lat} interactive>
      <VendorPin vendor={vendor} onClick={() => open(vendor.id)} />
    </MapOverlay>
  ))}
</InstantMap>
```

Overlays are ordinary DOM, so keep them to a few hundred. For more, use markers, or group them yourself with `clusterAt(markers, map.camera.zoom)` on `moveend` and render one overlay per group.

## Lines and circles

```js
map.shapes = [
  { type: "line", coordinates: [[-96.8, 32.78], [-84.39, 33.75]], color: "var(--brand)", width: 2.5, dash: [2, 1.4] },
  { type: "circle", center: [-87.63, 41.88], radius: 160934, fill: "var(--brand)", fillOpacity: 0.12, color: "var(--brand)", width: 1.5 },
];
```

In React, pass the same array as the `shapes` prop. Shapes are drawn under the markers, in the order given.

| Field | Shapes | Notes |
| --- | --- | --- |
| `coordinates` | line | Two or more `[lng, lat]` points, joined in order. |
| `center`, `radius` | circle | The radius is in metres, so the circle keeps its real size as the map zooms. |
| `color` | both | The stroke. Any CSS colour, including `var(--token)`, which is read from the page. A line without one uses `currentColor`; a circle without one has no outline. |
| `width` | both | Stroke width in pixels. Default `2`. |
| `opacity` | both | Stroke opacity. Default `1`. |
| `dash` | both | Dash and gap lengths in multiples of the width, as in MapLibre's `line-dasharray`. |
| `fill`, `fillOpacity` | circle | The inside. Default none. |

Coming from MapLibre or Mapbox: a `Marker` is an overlay, a `Popup` at a place is an interactive overlay with `data-anchor="bottom"`, a `line` layer is a line shape, and a `circle` layer, or a radius polygon, is a circle shape.
