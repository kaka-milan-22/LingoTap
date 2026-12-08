# LingoTap · Chrome Web Store submission pack

Release candidate v1.0.5. Browser regression tests use fixture responses. Live provider access and Developer Dashboard approval are separate checks.

## Store listing · English

**Name**

LingoTap

**Short description**

Translate selected text, hear it aloud, and save vocabulary with examples as you browse.

**Detailed description**

Select a word, sentence, or passage on a webpage and translate it in place. Use the selection popup or choose “Translate selection” from the right-click menu.

Translate into English, Simplified Chinese, Traditional Chinese (Taiwan), Japanese, Korean, Spanish, Italian, or French. Explore contextual meanings, pronunciation guidance when available, and example sentences. Listen with a browser-provided voice or enable optional AI-generated speech from OpenAI. Save words with their original context and translations, and back up or restore your vocabulary with JSON.

Translation requires a configured model service. Bring your own OpenAI, Anthropic, or Google Gemini API key, or configure an OpenAI-compatible gateway or local server. When you request translation or vocabulary details, LingoTap sends the relevant text to that service. When you use OpenAI speech, LingoTap sends the text you choose to hear to OpenAI. Provider charges may apply.

## Privacy practices · English

**Single purpose**

LingoTap helps users understand and learn from text they select while browsing by translating it in place, reading it aloud, and saving vocabulary with contextual examples for review.

**storage**

Stores provider settings, user-entered API keys and saved vocabulary in the current Chrome profile using chrome.storage.local. The extension uses these settings to make requested API calls and keeps the vocabulary available for review and user-initiated JSON backup and restore.

**contextMenus**

Adds a “Translate selection” action to the right-click menu. It passes the selected text to the translation overlay in the relevant frame only when the user chooses that action.

**HTTP/HTTPS content-script matches**

The bundled content script runs on ordinary HTTP and HTTPS pages, including embedded frames, to read an active text selection and display the inline translation controls and results. This supports selections on sites and in frames that cannot be known in advance. Selecting text opens the local controls. An API request is made when the user invokes translation or requests a related action that requires the configured service.

**Optional host permissions**

The manifest permits requesting host access for a user-configured OpenAI-compatible API whose origin cannot be known at build time. Settings request access for the configured API host and for OpenAI if cloud speech is enabled. The background worker checks that access before making requests. Remote APIs use HTTPS. HTTP is accepted only for localhost, 127.0.0.1 and [::1]. Chrome host match patterns cover the host and scheme across paths and may cover ports beyond the configured port. LingoTap sends requests to the specific configured endpoint and rejects redirects.

**Remote code declaration**

No. Translation API responses are parsed as data and rendered as text. Speech responses are treated as audio. There is no remote code execution in the reviewed source. Confirm against the packaged build before certifying.

## Data disclosure · proposed Dashboard selections

| Dashboard category | Selection | Rationale |
|---|---|---|
| Website content | Check | User-selected webpage text, source context, translations and vocabulary. |
| Authentication information | Check | User-provided API keys are stored locally and sent to the corresponding API in authentication headers. |
| Personal communications | Check, conservatively | The extension works on webmail and messaging pages and can transmit user-selected messages. It does not automatically monitor messages. |
| Personally identifiable information | No dedicated collection | No identity or profile fields are collected. Selected text may include names, email addresses or other identifiers and is sent verbatim. Confirm classification in the Dashboard if that use is marketed or explicitly supported. |
| Health information; Financial and payment information | No dedicated collection | No APIs or fields target these categories. Selected content can still contain them. |
| Location | Leave unchecked | No location permission or lookup. API operators can receive standard network metadata such as an IP address. |
| Web history | Leave unchecked | No website URL/title, browsing history or visited-site list is sent or stored. A URL may be included if it is itself part of the selected text. |
| User activity | Leave unchecked | Clicks, selection and keyboard events trigger local UI; no activity logging or telemetry was found in the reviewed paths. |

Certify the Dashboard data-use statements only after validating the distributed build and provider terms. Use the public [LingoTap Privacy Policy](https://github.com/kaka-milan-22/LingoTap/blob/code/PRIVACY.md) URL under Privacy practices and link it from Settings. Confirm the wording against the final build.

## Source data flow

| Action | Destination and payload |
|---|---|
| Select text | Inline script reads the active selection and its position. It requests non-secret UI preferences from the service worker. Selection alone does not invoke the provider. |
| Translate or choose the context-menu action | Background worker sends selected text, model and a prompt that includes the target language to OpenAI, Anthropic, Google Gemini API or the configured OpenAI-compatible host. OpenAI uses Chat Completions with a conditional Responses fallback. Only the fallback explicitly sets store:false, which is not a guarantee of zero retention. |
| Expand meanings or save a word | Vocabulary details can send original text, selected term and contextual meaning to the model. Saving may first request those details. The word, contextual source, translation and generated details are stored locally. |
| Load Models / Test | Load Models sends an authenticated model catalog request and no page text. Test sends the fixed sentence “The network connection is stable.” Save requests host access and writes settings without calling the provider. |
| System voice | The extension selects a matching localService voice. When none is available it stops playback and prompts the user to install a local voice. |
| OpenAI voice | Sends words, original passages or examples chosen for playback, including text in the vocabulary book, to https://api.openai.com/v1/audio/speech. Uses the OpenAI translation key when selected, otherwise a separate OpenAI speech key. Returns MP3 for playback. No microphone capture or persistent audio storage was found. |
| Local settings and vocabulary | chrome.storage.local, not chrome.storage.sync. Background restricts local storage access to trusted extension contexts and passes only UI preferences to the content script. No app-layer encryption of stored API keys. JSON backup contains vocabulary, source text and translations, without credentials or configuration. Import/Export is local. |

## Submission assets and reviewer instructions

Store icon (128 × 128) and inline translation screenshot (1280 × 800, opaque PNG): [icon](../public/icon/128.png) · [screenshot](store/inline-translation.png). The screenshot uses the bundled translation overlay with sample text and a fixture response.

Open Settings, select a provider authorized to process the sample text, enter a model ID and any required API key, grant host access, and save. Select a sentence on an HTTP or HTTPS page, click Translate, expand a word, and save it. Open Vocabulary from the toolbar to inspect the saved example. System voice needs an installed local voice for the source language. Supply working reviewer access through the private Dashboard channel if required.

## Open distribution questions

The package retains the built-in Gemini integration. Google's Gemini API terms restrict purpose, audience and geography, including use in clients likely to be accessed by minors. They also distinguish paid and unpaid data processing. Confirm that the intended public distribution and data flows qualify before submitting the Dashboard certification. The first-use notice discloses restrictions to users. It cannot establish publisher eligibility.

Verify the live provider and reviewer setup, then complete the publisher account, privacy fields and distribution settings in the Developer Dashboard.

## Sources

- [Manifest config](https://github.com/kaka-milan-22/LingoTap/blob/code/wxt.config.ts) · [Content script](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/content.ts) · [Background](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/background.ts) · [API client](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/model.ts) · [Endpoint validation](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/common.ts) · [Voice selection](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/voice.ts) · [Settings](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/options/main.ts)
- [CWS policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) · [Review process](https://developer.chrome.com/docs/webstore/review-process) · [Listing and asset sizes](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Registration](https://developer.chrome.com/docs/webstore/register/)
- [Gemini API terms](https://ai.google.dev/gemini-api/terms) · [OpenAI text-to-speech disclosure](https://developers.openai.com/api/docs/guides/text-to-speech) · [Web Speech localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
