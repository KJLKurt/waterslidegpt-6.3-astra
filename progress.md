Original prompt: Build a mobile-first, original Three.js water slide race PWA for path-scoped GitHub Pages hosting, with 12 NPCs, ramps, a jumpable shortcut, race and checkpoint practice, animated primitive people, touch and keyboard controls, local unlocks, audio and adaptive graphics, responsive menu, countdown, HUD, pause and timed results.

## Production brief — Splash Dash
- Race a duck float through a tropical archipelago. Steer to chain boost arrows and jump across the inside of a bend. Outrun twelve opponents and cross the checkered finish. Leaving the course ends a race. Practice returns the player to a checkpoint and records a separate time.
- Use a fixed-step track constraint with a raycast against a local section of the rendered course. Keyboard and multitouch steering work simultaneously with jump. Local settings and records belong to the installation path.
- Art plan: title.webp is a full-bleed sunny racing illustration. Layer a tilted two-line SVG wordmark, spray and checks over it with bright yellow primary controls. riders.js owns modular goggled human riders and duck floats. course.js owns the flume, striped rim and boost locations. world.js owns the island environment. Use soft 3D shapes, cyan water, tangerine, lime and white. Panels and HUD share rounded dark-blue type and white enamel controls. Celebrate a real first place with confetti, distinguish misses, show times and offer a retry.
- Review pass: no scripted outcome. Show steering and jump help, signal the jump lane before the split, distinguish race and practice. Verify edge failures, checkpoint reset, timing, rank, portrait framing, multi-touch and isolation of offline caches.
- Build handoff: implement this loop as a static Vite project, validate input and visuals in Chromium, then verify the production bundle under a subpath offline.

### Foundation
- Vite with relative base, manifest and per-scope hashed build cache. Added Pages workflow.
- Generated both orientations of the title art and stored prompts in ART.md.
- Created an 850 m course and local raycast sampling on the two rideable meshes.

### Simulation
- Fixed-step 60 Hz track movement, downward raycast, jumps, ramps, boost lanes, inner branch, checkpoint recovery, rank and finish times.
- Ran full races in Node. Idle player initially finished 8–9th, with excessive missed landings among rivals. Moved their typical takeoff later and adjusted pace.

### 3D rendering
- Added instanced humanoids and accessories, chase camera, animated water shader, flume rim, tropical islands, pennants, balloons, boost markings and finish.
- Added toggles for shadow maps, spray and an optional saturation/vignette render pass. Next, hook up menus and controls and inspect at phone sizes.

### Playtest 1
- Browser captures of the desktop and mobile menus, settings, rider selection, countdown, turns, ramps, split and finish reviewed. The skill client needed the project Playwright installation, so an unchanged copy runs from output/.
- Moved the chase view up and out to read the lane. Moved clouds away from the track, anchored trackside palms and corrected cap clipping. Improved NPC passing and spread, and let finishers coast away.
- Bot simulations showed that an almost perfect run could still lose. Reduced NPC pad acceleration and widened the shortcut jump window. Retesting.
- Second browser pass confirms better visibility. Six paired simulation samples per strategy showed idle runs at 6th–11th, and clean boost / shortcut runs consistently first. Added individual scenery frustum culling and a lower-detail sphere batch for opponents.

### Verification
- Eight simulation tests pass. They cover mesh heights, speed tie-breaks, jumping, all ramps, ray loss grace, recovery, missing the gap and winning through the shortcut.
- The built game installed offline under /slide-test/ and passed simultaneous touch steering and jumping, orientation, settings persistence, pause and resume, restart, separate records, falling, practice and end states.
- Added a full keyboard race to the browser test. Reached 1st in 31.07 seconds and verified Royal unlock. The rider preview now shows the full head. Adjusted WebGL startup to warm after the cover.
- Checked 320×568, 568×320, tablet and ultrawide layouts. Adjusted the compact record badge to avoid the practice toggle, and tightened portrait spacing. Added local third-party notices and deployment documentation.

### Release
- The final production build precaches 14 files. When third-party notices were added, the test-only server initially returned a 404 for text files. Added the missing MIME type, fallback for unknown types and a bounded wait for worker activation. Re-ran the full suite successfully, including the pre-existing sibling cache check.
- Deliverables include the GitHub Pages workflow, source tree, dist and zipped copies in output. Deployment is pending a destination repository. Follow-up verification on actual phones is recommended for frame pacing, thermal behavior and browser-specific audio policies.
