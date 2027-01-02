# Conor Cosnett

[Explore the 3D CV](https://conorcosnett.com/) or [open the CV index](https://conorcosnett.com/#index).

The playable CV lives in `cv/`. Vercel publishes that directory from `main` at [conorcosnett.com](https://conorcosnett.com/). Merge CV changes into `main` to update the live site. GitHub Pages serves the same files at [the original gallery URL](https://ccosnett.github.io/cv/) and keeps its separate homepage.

## Getting around

- Move with WASD, hold Shift to run and press Space to jump. You can steer in the air. Drag to turn or use the arrow keys to move and turn. On touchscreens, drag the stick or tap the floor.
- Walk through the arches and around the towers. Run up any of the four staircases or tap the steps to climb automatically. Turn around at the top for a view of the exhibits.
- Cross the orange arrows at any edge of the floor to come out on the opposite side. You keep your speed and direction, even mid-jump.
- Select an artwork, a map dot or a name. Near a sculpture, press E to open it. Drag the sculpture in the detail view to rotate it.
- Follow the gold arrow to the red rotary phone by the starting point. Walk up and press E, or tap the receiver or arrow to walk over and pick up. Your next tap chooses how to get in touch.
- Press Escape to return, or Home to reset the view. Each exhibit has a direct link, such as [TelSmart](https://conorcosnett.com/#telsmart).

## Red phone

The phone also opens from Contact or [Call Conor](https://conorcosnett.com/#call). Only **Call now** hands the mobile number to the device’s calling app. Desktop visitors can scan the QR code with a phone. Visitors can also copy the number or email instead. No microphone permission, server, or telephony credentials are needed.

The number is public. To change it, update the displayed number and the `tel:` link in `cv/index.html` together. Regenerate `cv/call.png` locally and check that scanning it returns the same link. The destination never comes from a query parameter or URL fragment.

## Running locally

From the repository root, run `python3 -m http.server 8764 --bind 127.0.0.1` and open [the gallery](http://127.0.0.1:8764/cv/). No build is required.

Edit role text, dates, positions and exhibit IDs in `cv/index.html`. The index, map and labels read that same content. Keep IDs stable for shared links. The original sculptures live in `cv/sculptures.js`. Without WebGL, the two still previews retain links to the CV. Without JavaScript, the page displays the text directly.

## Developer checks

With the local server running, use Node 20.10 or later in another terminal.

```sh
cd _tools
npm ci
npx playwright install chromium
npm test
```

Use `BROWSER_CHANNEL=chrome npm test` with an installed Chrome, or `npm test -- https://conorcosnett.com/` to check production. The movement tests cover stairs, collisions, gravity and edge crossings. Browser tests cover jumping, desktop and touch controls, opening roles, navigation, the phone platform, contact actions, fallback modes and sharing metadata. Running against `/cv/` also checks the link from the GitHub Pages homepage. The tests intercept external actions and mock the clipboard. They make no calls, bookings or email submissions.

Run `npm run vendor` from `_tools` to rebuild the local Three.js bundle and copy the Latin Manrope and IBM Plex Mono fonts. Versions are locked in `_tools/package-lock.json`. License files are alongside the assets in `cv/vendor` and `cv/fonts`. The preview images are captures of the starting scene with the interface hidden.
