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

The calculator engines are plain JavaScript and run under Node:

```sh
for f in test/*.test.js; do node "$f"; done
```

## Credits

The style palettes are adapted from the film styles in [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (CC BY-NC 4.0 docs).
