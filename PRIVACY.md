# LingoTap Privacy Policy

Last updated December 12, 2026

## What LingoTap does

LingoTap is a browser extension for translating selected text, hearing it read aloud, and saving vocabulary with contextual examples. This policy describes how the extension handles information when you use those features.

## Selected text and model services

On regular HTTP and HTTPS pages, including embedded frames, LingoTap reads the text you select to show its controls. When you request translation, the extension sends the selected text, the configured model identifier and instructions including your target language directly to your configured API. If you request additional meanings or save a word, the extension may also send the term, its contextual meaning and the original source text to generate vocabulary details. LingoTap does not attach your page URL or title to these requests. If your selection contains a URL, personal information or a private message, that material is part of the text sent.

Depending on your settings, the recipient is OpenAI, Anthropic, or the operator of the OpenAI-compatible gateway or server you configure. A gateway may forward requests to the model services it uses. Provider APIs receive your API key when required to authenticate requests. Load Models makes an authenticated catalog request. Test sends a fixed sample sentence instead of your browsing selection. LingoTap does not operate a relay for these requests.

Settings requests access to the selected API host. The background service worker checks host permission before sending requests and rejects redirects. Remote API requests use HTTPS. Plain HTTP is accepted only for loopback addresses on your device. The services you choose can receive ordinary network metadata such as your IP address. Their terms and privacy policies govern their handling and retention of requests. Before sending confidential content, check that your chosen service is authorized to process it.

## Read aloud

System voice uses the browser’s Web Speech API to read the text you choose. It selects a matching voice reported as local by the browser. If none is available, playback stops and the extension asks you to install one.

If you enable OpenAI speech and use a speaker control, LingoTap sends the text to OpenAI with an API key and speech settings to generate AI audio. This can include words, passages and examples from the translation overlay or vocabulary book. The extension plays the returned audio and does not save it to the vocabulary book. LingoTap does not request microphone access.

## Local storage, backups and deletion

On first use, LingoTap reads Chrome’s interface language locally to choose its initial interface and translation target. You can change either preference in Settings.

Provider settings, API keys and saved vocabulary are kept in the extension’s local storage in the current Chrome profile. Chrome restricts this storage to trusted extension contexts. The Settings page can display stored keys. Content scripts receive display preferences and the translation destination. LingoTap does not add application-level encryption to stored keys or use Chrome sync storage. Saved entries can include the original text, its translation, words, meanings, pronunciation information and examples. JSON export creates a local vocabulary file and excludes settings and API keys. Import reads the file you choose and merges its vocabulary into your local book. Exported files can contain content from your selections.

Settings and vocabulary remain in the profile until you change the settings or remove the extension and its local data. To stop using a stored key, remove or replace it in Settings as supported and revoke it with its provider if needed. Removing the extension does not delete backups you exported or records held by your API or speech providers. For provider-held records, use that provider’s privacy controls or contact the provider.

## Data use

LingoTap does not sell user data, use it for advertising or include developer analytics in the extension. LingoTap’s use of user data complies with the Chrome Web Store User Data Policy, including its Limited Use requirements.

## Contact and changes

For privacy questions, contact the maintainer through the LingoTap project’s [GitHub Issues](https://github.com/kaka-milan-22/LingoTap/issues). Please do not include API keys or private text in a public issue. Changes to this policy will be posted on this page with an updated date.
