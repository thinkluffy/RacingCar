# SUNSET CIRCUIT · 落日飞驰

A browser-based 3D low-poly racing game. Built with Three.js and vanilla JavaScript; runs directly from source and includes its own copy of the game engine.

## Run locally

```sh
npm run dev
```

Open http://localhost:4173. A local HTTP server is required for ES modules.

## Controls

- W / Up: accelerate
- S / Down: brake
- A / D or Left / Right: steer
- Shift + steering: drift with reduced grip, tire smoke and body yaw
- Space + throttle: nitro boost (starts full and only recharges while drifting)
- C: chase / cockpit camera
- Esc: pause / resume
- M: sound on / off
- Touch controls are shown on phones and touch devices.

Race five AI cars over one lap on the Nordschleife or three laps on the other circuits. Off-road driving slows the car, collisions cost speed, and the best lap persists in local storage. Race pauses on tab switch or window blur. Sound is enabled by default. Menu music plays before a race and fades into the starting countdown. Some browsers require a click or key press before playback.

All meshes are procedural: cars, terrain, circuit, canyon, trees, lake and start gate. Steering changes the heading of the car. Release the steering controls to drive straight, or hold Shift while steering to slide through a corner. WebGL is required. Google Fonts is optional and has system-font fallbacks.

## Validation

Run commands from the repository root. `npm run check` checks the game entry point and `npm test` runs race physics and finish-line tests on all seven circuits. Browser QA covers rendering, race start/countdown, acceleration, braking, nitro, camera, pause/resume, restart and responsive controls.

Three.js r170 is vendored in `src/game/vendor/three.module.js` (MIT license, see `src/game/vendor/LICENSE`).

The Nordschleife uses the full T13 loop. Its resampled centreline and elevation data are available in `src/game/data/nordschleife.json` under ODbL 1.0. Track geometry © OpenTrackData, derived from © OpenStreetMap contributors. Elevation comes from AWS Terrain Tiles. Road width, banking, forest and buildings are adapted for gameplay. [Source data and credits](https://github.com/chendo/opentrackdata/blob/main/ATTRIBUTION.md)

Suzuka uses the public Grand Prix lap profile calibrated to the 5.807 km four-wheel circuit. The road after Degner passes under the back straight approaching 130R. The deck clearance and approaches are modelled for the game. [Suzuka data and attribution](../src/game/data/suzuka.json)
