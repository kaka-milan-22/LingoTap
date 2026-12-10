# Changelog

## 1.0.7 — 2026-12-10

- Validate extension message senders, action fields and provider settings. Limit credential access to trusted contexts and return only recognized errors to callers.
- Restrict optional HTTP host access to loopback endpoints. Verify host permission before saving a custom endpoint and require trusted clicks for translation and playback controls.
- Update WXT development dependencies for Firefox profile handling, launcher argument parsing, temporary directories, notifications and esbuild. Preserve the Node.js 20.19.5 build and Vite’s compatible esbuild version.
