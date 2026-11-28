# Whistle Stop Academy

A painted side-scrolling train game for a child who cannot read yet. Phase 1 is the skeleton: the home station, the map of five worlds, and a save that still understands the old tablet.

The paintings in `assets/` are the published art from the original game. They are not redrawn.

## Play it

```bash
npm install
npm run build
npm run preview
```

Open the URL the preview server prints. The build writes one page to `publish/index.html` and copies the paintings next to it.

## Checks

```bash
npm test          # save migration, speech, manifest
npm run test:e2e  # Playwright, installed Chrome, six screen sizes
```

## Layout

- `src/` systems: save, learning, world, renderer, train, effects, audio, speech, screens
- `assets/` WebP paintings and `manifest.json` (measured sizes, lesson tables, unlocks)
- `tools/` the build, the preview server, and the Python art cutter
- `publish/` the generated page (not committed)
- `tests/` unit tests and Playwright

## Save

The key is still `whistle-stop-academy-v1`. An old save (tickets, stars, engines, cars, depot, caboose, horns, smokes, name, voice, stats) is migrated to version 2 the first time it loads.

## Publishing

`.github/workflows/pages.yml` builds the page and deploys it with GitHub Pages. In the repository settings, set Pages to **GitHub Actions**. The playable URL is `https://blugar205.github.io/zap-check-/` after that workflow succeeds on the default branch.
