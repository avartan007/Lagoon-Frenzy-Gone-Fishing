# Contributing to Lagoon Frenzy: Gone Fishing

Thank you for contributing to **Lagoon Frenzy: Gone Fishing**!

## Project Pillars

1. **Zero-Build, Zero-Engine Static Architecture**: The game runs on pure HTML5 Canvas 2D, CSS, and the Web Audio API (`index.html` + `src/{styles.css,data.js,audio.js,game.js}`). Do not introduce bundlers or heavy game frameworks without discussing it in an issue first.
2. **Zero Backend Database Dependency**: All career progress, audio preferences, and mid-level checkpoints must persist client-side via `localStorage` with exportable Base64/JSON backups so static hosting (Vercel, GitHub Pages, Render) remains free and offline-capable.
3. **100% Original Assets**: Never add copyrighted sprites, audio, or third-party proprietary artwork. All assets must be original or under permissive licenses (CC0 / MIT).

## Local Setup & Verification

```bash
git clone https://github.com/avartan007/Lagoon-Frenzy-Gone-Fishing.git
cd Lagoon-Frenzy-Gone-Fishing

# Run syntax checks and the deterministic smoke test suite
npm test

# Serve locally on http://localhost:3000
npm start
```

You can also serve the repo with `python3 -m http.server 3000`. To test mobile or iPad touch-swipe controls, open your computer's local LAN IP on your device.

## Submitting Changes

- Branch off `main` using a descriptive branch name (`feat/...`, `fix/...`, `chore/...`).
- Follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
- Ensure `npm test` passes with zero failures before opening a Pull Request.
- Test responsive layouts across desktop, tablet (`768px–1024px`), and mobile (`<768px`) viewports.
- See [AGENTS.md](./AGENTS.md) for the directory map and verification checklist.

## Reporting Bugs & Features

- **Bug Reports**: Include your browser, device/OS, and reproduction steps.
- **Security Issues**: Please follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](./LICENSE).
