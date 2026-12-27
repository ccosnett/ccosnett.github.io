# Conor Cosnett

[Explore the 3D CV](https://ccosnett.github.io/cv/) or [open the CV index](https://ccosnett.github.io/cv/#index).

GitHub Pages publishes the root of `main`. The booking form lives at `/`. The gallery under `/cv/` uses static HTML, CSS, ES modules and local assets.

## Getting around

- Move with WASD, hold Shift to run and press Space to jump. You can steer in the air. Drag to turn or use the arrow keys to move and turn. On touchscreens, drag the stick or tap the floor.
- Select an artwork, a map dot or a name. Near a sculpture, press E to open it. Drag the sculpture in the detail view to rotate it.
- Press Escape to return, or Home to reset the view. Each exhibit has a direct link, such as [TelSmart](https://ccosnett.github.io/cv/#telsmart).

## Running locally

From the repository root, run `python3 -m http.server 8764 --bind 127.0.0.1` and open [the gallery](http://127.0.0.1:8764/cv/). No build is required.

Edit role text, dates, positions and exhibit IDs in `cv/index.html`. The index, map and labels read that same content. Keep IDs stable for shared links. The original sculptures live in `cv/sculptures.js`. Without WebGL, the two still previews retain links to the CV. Without JavaScript, the page displays the text directly.

## Developer checks

With the local server running, use Node 20 or later in another terminal.

```sh
cd _tools
npm ci
npx playwright install chromium
npm test
```

Use `BROWSER_CHANNEL=chrome npm test` with an installed Chrome, or `npm test -- https://ccosnett.github.io/cv/` to check the published site. Tests cover desktop and touch controls, opening roles, navigation, fallback modes and the link from the homepage. No bookings or messages are submitted.

Run `npm run vendor` from `_tools` to rebuild the local Three.js bundle and copy the Latin Manrope and IBM Plex Mono fonts. Versions are locked in `_tools/package-lock.json`. License files are alongside the assets in `cv/vendor` and `cv/fonts`. The preview images are captures of the starting scene with the interface hidden.
