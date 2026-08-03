# YOPE Holo

Ten YOPE presets — logos, GUMMI//GLITCH team stickers and instant camera — with live WebGL holofoil, inertial touch rotation, soft peel transitions, custom uploads, and transparent 4096px PNG export.

Artwork comes from the official [YOPE press kit](https://yope.app/press). Brand tokens follow the supplied YOPE 2.0 design system: canonical lime `#CDFE08`, true black and Inter. The primary acid wordmark is a deterministic 4096px composite built from the official vector mark.

The renderer uses Three.js with an exact distance-field cut line, view-dependent diffraction, thin-film iridescence, metallic grain, print relief and a physical corner curl. No settings panel, server uploads or tracking.

## Run

```sh
npm install
npm run dev
```

## Deploy

```sh
npm run build
npx wrangler pages deploy dist --project-name holo-sticker
```

The WebGL renderer is adapted from the MIT-licensed [jal-co/holosticker](https://github.com/jal-co/holosticker). See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## License

MIT
