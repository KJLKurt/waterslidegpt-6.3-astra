# Splash Dash

A single-player 3D waterslide race for mobile and desktop. Twelve computer-controlled riders compete with you on an original 850 m course. The game uses Three.js and Vite, runs entirely in the browser and bundles its art, fonts and sound synthesis locally.

## Play

- Choose **Play Race** to start a three-second countdown. The float accelerates automatically.
- Drag the thumbstick or press **A / D** or **← / →** to move across the slide. Tap **Jump** or press **Space**. You can steer while jumping, with less control in the air.
- Aim for the gold speed pads. The three ramps launch you automatically. Around 25% progress, line up on the right purple lane and jump just before the gap to take the shorter route. Stay left for the uninterrupted main route.
- In Race, leaving the slide ends the run. **Practice** returns you to your last checkpoint with the clock running. The two modes have separate best times.
- Use the pause button or **P / Escape** to pause. **F** toggles browser fullscreen where supported. When in fullscreen, Escape can also leave fullscreen.
- **Rider** previews five looks. Finish a race to unlock Sunset and win one to unlock Royal. Practice runs don't unlock riders.
- **Settings** can swap the controls, tune steering, and change audio, shadows, post-processing, splash effects and speed lines. Auto graphics adjusts resolution up to 1.5×. Low caps it at 1×. Shadows default off on touch-first devices.

## Run locally

Use a recent Node.js 22 release (22.12 or later) and npm.

```sh
npm ci
npm run dev
```

Open the address printed by Vite in a WebGL 2 browser. The production service worker is disabled during development.

```sh
npm run build
npm run preview
```

The build command creates the complete static site in `dist/` and generates a versioned service worker from the final file contents. Serve this directory over HTTPS or on localhost. Opening the HTML directly from disk won't run the PWA.

## GitHub Pages

Push the source tree including `.github/workflows/pages.yml` to the main branch of a GitHub repository. In **Settings → Pages → Build and deployment**, set the source to **GitHub Actions**. Run **Publish Splash Dash** manually from Actions or push to main. The workflow runs the simulation tests, builds, and publishes the contents of `dist/`.

For a branch-based Pages setup, copy the **contents** of `dist/` into the configured publish directory instead. Keep `index.html`, `manifest.webmanifest`, `sw.js`, icons, art and the assets directory together.

## Offline behavior and local data

Vite uses a relative base. The manifest ID, start URL, scope and worker registration resolve to the installation directory. Hosting at `https://username.github.io/repo-name/` requires no source edits. After the first online load completes and the service worker has installed, reload the same address offline to play.

The worker serves only its own precached URLs. Cache names include the full scope and a content hash. Activation removes older versions with that exact scope. A waiting update takes over after older tabs close. The settings, selection, unlocks and records share one localStorage entry keyed by installation path. Clearing site data removes local progress. There is no account, telemetry, network leaderboard or runtime CDN.

## Verification

```sh
npm test
npx playwright install chromium --only-shell
npm run test:browser
```

The browser test serves a production build at a temporary subpath, switches Chromium offline, and checks two-finger controls, rotation, settings, checkpoint recovery, losses, finishing, a keyboard win via the shortcut and persisted unlocks. Captures are saved in `output/checks/`.

## Source guide

- `src/course.js` defines the sampled path, elevation, banking, ramps, branch and downward raycasts.
- `src/race.js` simulates motion at 60 fixed steps per second, including NPC decisions and progress ranking.
- `src/view.js`, `src/riders.js`, `src/flume.js`, `src/world.js` and `src/water.js` handle camera, instancing, procedural characters, scenery and effects.
- `src/main.js` manages input, state transitions, preferences, the HUD and test hooks. `src/audio.js` synthesizes music and effects with Web Audio.
- `ART.md` records the title illustration prompts. `scripts/icons.mjs` makes the app icons. Runtime third-party notices are in `public/third-party-notices.txt`.
