# LingoTap · Chrome Web Store submission pack

Source reviewed 7 December 2026 · branch code · v1.0.3 · commit abc19e7132bdfb713fcc7ea5d60f9bab9a392198. GitHub compare returned identical. Scope: static review of the extension entry points, network client, voice selection, storage and documentation. The upload ZIP and live provider traffic were not independently tested.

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
| System voice | Web Speech API receives the text chosen for playback. Voice ranking does not filter localService, and Chrome may select a default voice if there is no match. A browser/OS voice can therefore use a remote speech service. |
| OpenAI voice | Sends words, original passages or examples chosen for playback, including text in the vocabulary book, to https://api.openai.com/v1/audio/speech. Uses the OpenAI translation key when selected, otherwise a separate OpenAI speech key. Returns MP3 for playback. No microphone capture or persistent audio storage was found. |
| Local settings and vocabulary | chrome.storage.local, not chrome.storage.sync. Background restricts local storage access to trusted extension contexts and passes only UI preferences to the content script. No app-layer encryption of stored API keys. JSON backup contains vocabulary, source text and translations, without credentials or configuration. Import/Export is local. |

## Release gates

1. Add a short notice in Settings before Save, Test or Load Models explaining the selected destination, what is sent and that provider policies apply. Also show the destination near Translate or before the first request, including when the first request is through the context menu. Explain that expanding or saving a word can send its original context. The existing speech note already says that OpenAI receives the text when the speaker is clicked. Label OpenAI playback “AI-generated voice” in the UI. For System voice, either disclose browser/OS remote voices or explicitly select only localService voices and handle the case where none is available without falling back to an unknown voice.
2. Publish the policy and confirm provider treatment before certifying Limited Use. In particular, Google’s published Gemini terms describe product improvement and possible human review for unpaid usage, with regional exceptions, and the form of service and audience eligibility also depend on the terms in force. Check that the paid Gemini API is permitted for the intended audience and that configured projects are billed. BYOK alone cannot verify billing. The launch plan retains the built-in Gemini provider. Before users first send text to Gemini, explain that LingoTap cannot verify whether their key belongs to a billed project and tell users not to submit personal, sensitive or confidential content through unpaid Gemini API access. Document this in reviewer notes and resolve any questions raised during review before certifying the data-use statements. Apply the same review to OpenAI, Anthropic and user-selected gateways, with a clear instruction to use endpoints authorized to process the content. Avoid promising no provider retention or training unless verified.
3. Keep the inline workflow if it is central to the product. Explain why the content script runs on HTTP/HTTPS pages and in frames; this is separate from optional API network access. Narrow the optional HTTP patterns to the actual loopback hosts if Chrome/WXT accepts those match patterns and the build verifies them. Keep the optional HTTPS wildcard if arbitrary HTTPS gateways remain supported, request hosts individually, and check that Chrome shows only the intended site access. Do not allow credentials or page text to travel to remote plain HTTP hosts. Test the loopback exception and present it as local plaintext transport.
4. Build a clean Chrome MV3 ZIP and review the generated manifest and packaged files. Verify no keys, test fixtures or remotely hosted executable code are present. Test the real Chrome permission prompt, denied access, the right-click flow on a nested frame, the actual configured provider, both voice paths and a JSON round trip. Provide the reviewer with working instructions and, if needed, a limited-use test credential through the private review channel or offer an equivalent working review setup. Do not put credentials in the ZIP, store listing or screenshots.
5. Prepare the store assets. Upload a 128×128 icon and 1–5 screenshots. Use 1280×800 for the submission; the listing guide also accepts 640×400. Use JPEG or opaque 24-bit PNG. Suggested screenshots: inline translation on a sample page, contextual meanings/examples, and vocabulary review. Optional small tile 440×280, marquee 1400×560, plus a YouTube demo. Use sample text and hide all real keys, account details and private content.
6. Enable Google account 2-Step Verification and register in the Developer Dashboard. Budget about US$5 one time per developer account. Google’s registration guide confirms a one-time fee; the local checkout controls the final currency and taxes.

## Sources

- [Reviewed commit](https://github.com/kaka-milan-22/LingoTap/commit/abc19e7132bdfb713fcc7ea5d60f9bab9a392198)
- [Manifest config](https://github.com/kaka-milan-22/LingoTap/blob/code/wxt.config.ts) · [Content script](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/content.ts) · [Background](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/background.ts) · [API client](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/model.ts) · [Endpoint validation](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/common.ts) · [Voice selection](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/voice.ts) · [Settings](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/options/main.ts)
- [CWS policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) · [Review process](https://developer.chrome.com/docs/webstore/review-process) · [Listing and asset sizes](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Registration](https://developer.chrome.com/docs/webstore/register/)
- [Gemini API terms](https://ai.google.dev/gemini-api/terms) · [OpenAI text-to-speech disclosure](https://developers.openai.com/api/docs/guides/text-to-speech) · [Web Speech localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
