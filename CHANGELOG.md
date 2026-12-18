# Changelog

## 1.1.2 — 2026-12-18

- Reorder target languages in Settings by dragging a row or using the arrow keys. The order saves automatically and updates open translation menus without changing the default language.
- Move the translation popup by its top handle. Double-click the handle to reset its position. A new selection opens the popup beside the selected text.
- Refresh the light and dark themes across Settings, Vocabulary and the translation popup. Improve the visibility of playback controls.
- Clarify local translation, API key requirements and saved examples in the extension name and description across all eight locales.

## 1.1.0 — 2026-12-16

- Update the selection menu in place across reloads and sort model lists newest first.
- Require a Cloud AI model and preselect the newest identifiable text model when loading the catalog.
- Keep original text and keyword pronunciation in both the popup and Vocabulary.
- Display the installed manifest version in Settings and Vocabulary. Mark words as mastered to hide them from local suggestions.
- Start new profiles on Chrome Local AI. Download language models on demand and keep existing cloud configurations on upgrade.
- Suggest keywords locally, read source text using installed voices, adjust playback and search Vocabulary. Delete a word and all its examples in one step.
- Add BYOK support for Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub). Support streamed responses and manual model IDs.
- Add Thai to the interface, translation targets and Chrome Web Store listing.
- Migrate Traditional Chinese interfaces and translation targets to Simplified Chinese. Preserve saved vocabulary and translations.

## 1.0.8 — 2026-12-13

- Apply the default target language immediately and keep it in sync when saving settings.
- Show the target language on the Translate button and use it for the translation request.
- Prevent two running copies of the extension from displaying overlapping translation controls in the same frame.
- Include eight interface languages in the GitHub release package.

## 1.0.7 — 2026-12-12

- Localized store build (after the original v1.0.7 tag): translate the manifest, settings, vocabulary, selection menu, popup and errors into eight languages. Preserve saved preferences. See the [localized store copy](docs/chrome-web-store.md).
- Fix startup of the packaged Settings page, content script and service worker when Chrome supplies its interface language.
- Select and copy translated text directly from the popup using the browser’s native copy shortcut.
- Validate extension message senders, action fields and provider settings. Limit credential access to trusted contexts and return only recognized errors to callers.
- Restrict optional HTTP host access to loopback endpoints. Verify host permission before saving a custom endpoint and require trusted clicks for translation and playback controls.
- Update WXT development dependencies for Firefox profile handling, launcher argument parsing, temporary directories, notifications and esbuild. Preserve the Node.js 20.19.5 build and Vite’s compatible esbuild version.
