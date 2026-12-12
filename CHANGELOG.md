# Changelog

## 1.0.7 — 2026-12-12

- Localized store build (after the original v1.0.7 tag): translate the manifest, settings, vocabulary, selection menu, popup and errors into eight languages. Preserve saved preferences. See the [localized store copy](docs/chrome-web-store.md).
- Fix startup of the packaged Settings page, content script and service worker when Chrome supplies its interface language.
- Select and copy translated text directly from the popup using the browser’s native copy shortcut.
- Validate extension message senders, action fields and provider settings. Limit credential access to trusted contexts and return only recognized errors to callers.
- Restrict optional HTTP host access to loopback endpoints. Verify host permission before saving a custom endpoint and require trusted clicks for translation and playback controls.
- Update WXT development dependencies for Firefox profile handling, launcher argument parsing, temporary directories, notifications and esbuild. Preserve the Node.js 20.19.5 build and Vite’s compatible esbuild version.
