# Sunset Circuit

A low-poly browser racing game built with Three.js. Race five rivals through Canyon Run, Grand Prix, Alpine Pass, Coral Coast, Paris Riverside, the Nürburgring Nordschleife, and Suzuka. [Play online](https://www2.cyslabs.com/)

## Run locally

Local development requires Node.js, npm, and Python 3. The game dependencies are bundled with the source. From the repository root, run `npm run dev`, then [open the local game](http://localhost:4173/).

## Project layout

| Path | Contents |
| --- | --- |
| `src/game/` | Game code, HTML, styles, audio, and Three.js |
| `src/tests/` | Tests for the circuits, vehicle physics, and race flow |
| `src/build.mjs` | Build script for the static site |
| `output/web/` | Built site, ready to deploy |
| `doc/` | Driving guide and game preview |

## Check, test, and build

```sh
npm ci
npm run check
npm test
npm run build
```

The production build bundles and obfuscates the game code and minifies the vendored Three.js module. The development server serves the original source files.

To deploy with Nginx, copy the contents of `output/web/` to the site's document root. For the Sites hosting workflow, run `npm run build:sites` to generate the configured `dist/` directory.

[Driving guide](doc/game.md) · [Game preview](doc/sunset-circuit-preview.jpg)

## License

The original game code is available under the [MIT License](LICENSE). The bundled Three.js renderer carries its [own MIT notice](src/game/vendor/LICENSE).

The Nordschleife and Suzuka route data carry an ODbL 1.0 notice. The menu recording requires separate permission for reuse. Vehicle names and marks belong to their respective owners. See the [asset notices](src/game/ASSET-LICENSES.txt).
