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

The page opens in a walkable 3D hall (**Exit to 2D view** returns to the classic page; **Walk the 3D hall** goes back in). It is a room (three.js, loaded from jsDelivr) with every exhibit on its own desk: classic, mid-century, lab bench, drafting table, museum plinth, café, executive and standing desks, dressed with lamps, plants, books, globes, slide rules and more, all chosen from a seed so each desk looks the same on every visit. Each playable calculator runs the same firmware as the main page; its face is painted live from the 2D calculator onto a texture.

- Keyboard and mouse: WASD or arrows to walk, Shift to run, click to look with the mouse. Aim at a calculator: **E** picks it up, a click presses the key under the dot. While holding it, click its keys or type, wheel zooms, **Tab** puts it down.
- Gamepad: left stick walks, right stick looks, **A** picks up. While holding: D-pad or left stick chooses a key, **A** presses, **X** 2nd/SHIFT/f, **Y** ALPHA/g, LT/RT zoom, right stick tilts, **B** puts it down, Start exits.
- Touch: drag the lower left to walk, drag elsewhere to look, tap a calculator to pick it up, tap its keys.

## Controller on the 2D page

A gamepad also works outside the hall: the D-pad or left stick moves a highlight over the calculator's keys, **A** presses, **B** clears, **X** is 2nd/SHIFT, **Y** is ALPHA, **LB/RB** switch calculators, the right stick scrolls, **Select** opens the description and **Start** enters the 3D hall.

## Tests

The calculator engines are plain JavaScript and run under Node. `npm install` fetches the Python runtime used by the Python app tests (they are skipped without it):

```sh
npm install
npm test
```

## Python app

The color TI-84-style exhibits include a Python app that runs real CPython in the browser via [Pyodide](https://pyodide.org), loaded from jsDelivr on first use. TI's `ti_system`, `ti_plotlib`, `ti_draw` and `ce_turtl` modules are re-created from their documented behavior.

## CAS

The CAS exhibits use [Algebrite](https://github.com/davidedc/Algebrite) (MIT licence), loaded from jsDelivr on first use, with a translation layer in `js/cas.js` for TI-style commands (solve, zeros, cSolve, derivative, integral, limit, comDenom, approx) and numeric fallbacks.

## Credits

The style palettes are adapted from the film styles in [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (CC BY-NC 4.0 docs).

## Works without a CDN

`vendor/` holds unmodified copies of three.js 0.187.0 (3D hall), Algebrite 1.4.0 (CAS) and
Pyodide 314.0.8 (Python), with their licenses in `vendor/LICENSES.txt`. The page uses these
local copies when they are present and falls back to cdn.jsdelivr.net when they are not, so the
museum runs fully offline when served from this repository (for example with
`python3 -m http.server`).

## Whole-museum sweep

`test/sweep.py` (Playwright + Chrome, with `python3 -m http.server 8765` running in the repo)
opens every exhibit in a fresh page, presses 400 random keys from a fixed seed plus typed input,
and reports uncaught errors or blank screens.
