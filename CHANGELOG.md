# Changelog

All notable changes are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [0.3.2]

### Fixed

- Bundled apps no longer preload an obsolete package chunk when the map becomes interactive. The app bundler controls preloading. The standalone script still preloads its own files.
- Repeating the same gesture retries an engine load that failed. The first failed attempt no longer produces an unhandled promise rejection.
- A failed poster request now lets `whenIdle()` settle.

## [0.3.1]

### Fixed

- `fitBounds` applied uneven padding twice, so with `{ left: 150 }` the bounds moved 225 px and could land under the panel. They now land inside the padding.
- With `load="none"`, a camera change scaled the old picture, and a new picture that arrived later kept that scale, so pins sat in the wrong place. A new picture now shows at its own camera, and a map that draws its own picture fetches a new one when the camera changes.
- A map with `load="none"` is a picture to assistive tech: `role="img"`, out of the tab order, without the "map" role description.
- The map's accessible name comes from the first image's `alt` when there is no `aria-label`, and `alt` on `<InstantMap>` names the map, not only its image.

## [0.3.0]

### Added

- Overlays: children with `slot="overlay"` and `data-lng`/`data-lat` are pinned to places and follow the map, over the first image as well as the live map. `data-anchor` picks which point sits on the place; `data-interactive` lets an overlay take clicks without panning the map. In React, `<MapOverlay lng lat anchor interactive>` inside `<InstantMap>`.
- Lines and circles: `map.shapes` (the `shapes` prop in React) draws lines through points and circles with a radius in metres, with colour (CSS variables work), width, opacity, dash and fill.
- `padding` on `setCamera` and `flyTo`: the point lands in the middle of what a side panel leaves clear. `paddedCenter()` gives the same centre for a first view.
- The code that draws overlays and shapes is a separate file (about 1.4 KB gzipped) fetched only by a page that uses them.

### Changed

- The up-front budget is 8448 bytes gzipped, up from 8192, for camera padding and the overlay slot, which must work before the engine loads.

## [0.2.0]

### Added

- The places in the first picture as a hidden list inside the element (`<ul data-im-places>`), rendered by `posterHtml()` and `<InstantMap>`, so crawlers, screen readers and AI agents read them before any script runs. The live map adopts the list and keeps it current. `places` option to change the limit or leave it out.
- `agent-tools` attribute (`agentTools` prop, `agentTools` option): offers `describe`, `find` and `show` tools to the browser's AI agent through WebMCP (`document.modelContext`, or `navigator.modelContext` in early previews). Loaded in its own 2.7 KB file, only when the browser has WebMCP.
- `instantmap-js/agent`: `mapTools(map)`, `registerMapTools(map, options)` and `describeMap(map)`, for an app's own assistant.
- `describeView`, `markersIn`, `nearest`, `distanceKm`, `viewBounds`, `viewGroups`, `placesHtml` and `placeItemsHtml` in `instantmap-js` and `instantmap-js/server`.
- Worker: `GET /describe`, the same address as `/static`, answers with what that picture shows as JSON.

### Changed

- The engine's place list is in the element's light DOM rather than its shadow root, so it is reachable by tools that do not enter shadow roots.

## [0.1.1]

### Added

- `detail` attribute (`auto`, `high`, `low`): on a slow connection or with data saving on, pictures are requested at 1× instead of 2×.
- Benchmarks (`bun run bench`), a comparison tool and one-command profiling (`bun run profile`), with results published at `/benchmarks/`.
- Worker: optional `MAP_DATA` bucket and `MAP_ARCHIVE` name. Map data is read straight from a PMTiles archive in R2, with no request to a tile server.
- Worker: fetched vector tiles are shared between neighbouring pictures and kept in the R2 bucket, so a screen of nine uncached tiles makes 25 requests to the tile source instead of 81, and none once the area has been seen.
- Benchmarks: a whole-screen case that counts requests to the tile source, and `--source-delay`.
- Worker: Cloudflare Workers Cache in front of the Worker, a rate limit on uncached renders, and one log line per render with fetch and draw times.
- `fitView(boundsOrMarkers, { width, height }, options)`: the camera `fitBounds` would move to, without a map, for building a fitted poster. `fitBounds` and `fitView` take `minZoom` and `wholeZoom`.
- `posterSources(options, detail)`: a poster's `src` and `srcset`.
- `detail` prop on `<InstantMap>` and option on `posterHtml`.

### Changed

- 2× JPEGs use quality 60 instead of 72, about 16% smaller.
- `<InstantMap>` and `posterHtml` posters offer 1× and 2× in a `srcset` and the browser picks by screen density, instead of always asking for 2×. `detail` `"low"` or `"high"` asks for one density.

### Fixed

- `whenIdle()` no longer waits forever when the map is already idle with one more frame to draw.

## [0.1.0]

### Added

- Smaller loader: about 7 KB gzipped up front, and the engine, about 11 KB, loads on first intent.
- Sprite-based marker drawing.
- Tile retry.
- Redesigned built-in card with layouts, CSS custom properties, `<template data-card>` and image warming.
- `brandTheme()` and `brandThemeFromCss()`.
- New entry points `instantmap-js/card` and `instantmap-js/brand`.
- Worker: canonical cache keys, upstream timeout and retry, lighter 2x JPEGs, an optional R2 tile store, an optional rate limit and `/health`.

### Changed

- No tile requests for zoom levels an animation only passes through.

### Removed

- `map.palette`. Use `resolvePalette`.
- `defaultPopup`. Use `defaultCard` from `instantmap-js/card`.

Initial version.
