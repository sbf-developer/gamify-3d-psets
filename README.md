# Runtime

A 3D browser game for practising the Group A code (Runoff, Readability, Movies) by acting it out.
The files in `code/` are the submitted solutions, unchanged. The game reads them and lights up the line you are running.

## Play locally

Browsers do not load game files from a double-clicked page, so start a small server in this folder:

    python3 -m http.server 8000

Then open http://localhost:8000. There is no build step and nothing to install.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Space | Jump, press again in the air for a double jump |
| Shift | Dash |
| Click or F | Hit, grab or throw |
| E | Use |
| C | Show or hide the code |
| M | Sound on or off |
| Esc or P | Pause, graphics setting |

## Where things are

- `src/engine.js` renderer, input, camera, physics, loop
- `src/assets.js`, `src/env.js`, `src/fx.js`, `src/audio.js` characters, scenery, effects, sound
- `src/player.js` the hero
- `src/hub.js` the island
- `src/runoff.js` and the other world files hold one game mode each, listed in `src/modes.js`
- `code/` the three solutions

## Credits

Characters and scenery by [Kay Lousberg (KayKit)](https://www.kaylousberg.com), CC0. Rendering with [Three.js](https://threejs.org), MIT. Letters use the Helvetiker typeface from the Three.js examples.
