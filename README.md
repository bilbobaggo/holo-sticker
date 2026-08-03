# YOPE Holo

Pick one of nine YOPE stickers or drop your own. Move the pointer. Watch the foil react.

Static HTML, CSS and Canvas. No dependencies, build step, server uploads or tracking.

Built-in assets combine public [YOPE site](https://yope.app) artwork, the official [press kit](https://yope.app/press), and four generated collectible holo variations. Brand tokens follow the supplied YOPE 2.0 design system: canonical lime `#CDFE08`, true black and Inter.

## Run

```sh
python3 -m http.server 4173
```

Open `http://localhost:4173`.

## Deploy

```sh
npx wrangler pages deploy . --project-name holo-sticker
```

Inspired by [jal-co/holosticker](https://github.com/jal-co/holosticker). This implementation is independent and intentionally tiny.

## License

MIT
