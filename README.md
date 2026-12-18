# Calculator museum

A browser-based museum of TI, HP and Casio calculators. Each playable exhibit is an original simulator design with original firmware written for this project — not the makers' software, ROMs or artwork.

## Run it

Open `index.html` through any static web server, for example:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000/
```

Use **Prev / Next** at the top to step through the exhibits, and the **Style** menu to reskin the museum.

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
