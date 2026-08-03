# Holo Sticker

Drop a sticker. Move the pointer. Watch the foil react.

Static HTML, CSS and Canvas. No dependencies, build step, uploads or tracking.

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
