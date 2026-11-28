# SUNSET CIRCUIT · 落日飞驰

A browser-based 3D low-poly racing game. Built with Three.js and vanilla JavaScript; no build step or runtime CDN dependency for the game engine.

## Run locally

```sh
cd sunset-circuit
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

Complete three laps against three AI cars. Off-road driving slows the car, collisions cost speed, and the best lap persists in local storage. Race pauses on tab switch or window blur. Sound is enabled by default and starts when the player begins a race.

All meshes are procedural: cars, terrain, circuit, canyon, trees, lake and start gate. The game uses forgiving arcade steering constrained to the circuit. WebGL is required. Google Fonts is optional and has system-font fallbacks.

## Validation

`npm run check` validates JavaScript syntax. Browser QA covers rendering, race start/countdown, acceleration, braking, nitro, camera, pause/resume, restart and responsive controls.

Three.js r170 is vendored in `dist/vendor/three.module.js` (MIT license, see `dist/vendor/LICENSE`).
