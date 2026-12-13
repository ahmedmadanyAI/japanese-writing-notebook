# Contributing

1. `npm install`, then `npx playwright install --with-deps chromium webkit firefox` once.
2. `npm start` and open http://localhost:4173/?nosw#home (`?nosw` skips the offline cache while editing).
3. Keep logic in `src/core/` (pure, unit tested) and drawing in `src/screens/` and `src/ui/`.
4. Put interface text in `src/strings.js`.
5. Add or update tests: unit tests in `tests/unit/`, browser tests in `tests/e2e/` (use the helpers in
   `tests/e2e/helpers.js` to write characters on the pad).
6. Before committing: `npm run build:sw && npm run build:single && npm test`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how the pieces fit together.
