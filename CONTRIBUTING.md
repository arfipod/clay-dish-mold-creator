# Contributing

1. Create a branch from `main`.
2. Keep the application as a static site, without requiring a backend for the basic functions.
3. Run `npm test` and `npm run check`.
4. Add a test whenever you change the geometry, the volume calculation or the exporters.
5. Do not include third-party font files in the repository.
6. Describe in the pull request any change that may alter measurements or compatibility with previous JSON designs.

Persisted parameters include a `version` field. Incompatible changes must be accompanied by an explicit migration.
