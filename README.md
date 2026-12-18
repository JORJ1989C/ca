# Calculator museum

A browser-based museum of TI, HP and Casio calculators. Each playable exhibit is an original simulator design with original firmware written for this project — not the makers' software, ROMs or artwork.

## Run it

Open `index.html` through any static web server, for example:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/
```

Use **Prev / Next** at the top to step through the exhibits, and the **Style** menu to reskin the museum.

## 3D hall

**Walk the 3D hall** opens a walkable room (three.js, loaded from jsDelivr) with every exhibit on its own desk. Each playable calculator runs the same firmware as the main page; its face is painted live from the 2D calculator onto a texture.

- Keyboard and mouse: WASD or arrows to walk, Shift to run, click to look with the mouse. Aim at a calculator: **E** picks it up, a click presses the key under the dot. While holding it, click its keys or type, wheel zooms, **Tab** puts it down.
- Gamepad: left stick walks, right stick looks, **A** picks up. While holding: D-pad or left stick chooses a key, **A** presses, **X** 2nd/SHIFT/f, **Y** ALPHA/g, LT/RT zoom, right stick tilts, **B** puts it down, Start exits.
- Touch: drag the lower left to walk, drag elsewhere to look, tap a calculator to pick it up, tap its keys.

## Tests

The calculator engines are plain JavaScript and run under Node. `npm install` fetches the Python runtime used by the Python app tests (they are skipped without it):

```sh
npm install
npm test
```

## Python app

The color TI-84-style exhibits include a Python app that runs real CPython in the browser via [Pyodide](https://pyodide.org), loaded from jsDelivr on first use. TI's `ti_system`, `ti_plotlib`, `ti_draw` and `ce_turtl` modules are re-created from their documented behavior.

## Credits

The style palettes are adapted from the film styles in [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (CC BY-NC 4.0 docs).
