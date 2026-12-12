<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="">
</p>

<h1 align="center">LingoTap — Turn everyday browsing into English learning.</h1>

<p align="center">Select a sentence on the page to translate it and hear it read aloud.<br>Save a word with its sentence so you can revisit how it was used.</p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme"><img alt="Website" src="https://img.shields.io/badge/website-LingoTap-166534?style=flat-square"></a> <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg"><img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome_Web_Store-install-356347?style=flat-square"></a> <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-59645d?style=flat-square"></a> <a href="https://github.com/kaka-milan-22/LingoTap/releases/tag/v1.0.7"><img alt="Source release: v1.0.7" src="https://img.shields.io/badge/release-v1.0.7-59645d?style=flat-square"></a></p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Official website</a> · <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg">Install from Chrome Web Store</a> · <a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme#demo">Interactive demo</a> · <a href="https://lingotap.kakacn.com/guides/how-to-use-lingotap/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Documentation</a> · <a href="https://lingotap.kakacn.com/guides/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Learning guides</a> · <a href="https://lingotap.kakacn.com/privacy/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Privacy policy</a> · <a href="https://github.com/kaka-milan-22/LingoTap/issues">Report an issue</a></p>

<p align="center"><sub>Desktop Chrome · Manifest V3 · 8 target languages · <a href="LICENSE">MIT License</a></sub></p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

## Interface preview

<p align="center">
  <img src="docs/store/screenshots/en/01-translate.png" width="640" alt="LingoTap translates an English sentence about a network buffer into Chinese and shows its meaning in context">
</p>

Built with WXT and TypeScript, LingoTap offers eight interface and translation languages. New profiles follow the browser language when supported, with English as the fallback. The initial translation target follows the interface, except that English defaults to Simplified Chinese. Adjust the interface, target and dark theme independently in Settings.

## Installation

### Install the Chrome extension

Install LingoTap from the [Chrome Web Store](https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg), pin it in the extensions menu, then open **Settings** from the toolbar.

To try the eight-language build from source, use the `code` branch. The GitHub tag `v1.0.7` points to the earlier build.

### Build from source

The project includes an npm lockfile and has been built with Node.js 20.19.5.

```sh
npm ci
npm run check
npm run zip
```

Load the unpacked build from `.output/chrome-mv3`. The distribution archive is `.output/lingotap-1.0.7-chrome.zip`. After rebuilding, click **Reload** on the extension in Chrome and refresh the target webpage.

Source version **v1.0.7** restricts credential access to trusted extension contexts and checks the sender and payload of extension messages. See the [changelog](CHANGELOG.md).

## First translation

1. Select your **Provider** and enter its API key. For **Custom (OpenAI-compatible)**, also enter the API base URL. You can leave the key empty for a local service that allows unauthenticated requests.
2. Click **Load Models**, allow access to the API host when prompted, and search for a text-generation model. You can also type a model ID directly.
3. Click **Test Translation**, then **Save**. Refresh an open webpage, select a sentence, and click **Translate**.

## Supported LLM models

| Provider in Settings | Translation models | API used |
| --- | --- | --- |
| OpenAI | GPT text models available to your key. The initial model ID is `gpt-4o-mini`. | Chat Completions, with a Responses API retry when the service reports an endpoint mismatch |
| Claude (Anthropic) | Claude Haiku, Sonnet, and Opus models available to your key | Messages API |
| Custom (OpenAI-compatible) | Text models served by a compatible gateway or local server | Chat Completions at the configured base URL, e.g. `http://localhost:11434/v1` |

**Load Models** reads the provider’s catalog using your key. Pick a model that generates text and can return the requested JSON. Catalogs can also contain embedding and audio models. If a gateway omits `GET /models`, enter its model ID manually. Remote custom endpoints use HTTPS. HTTP is supported on localhost.

## Translate and collect vocabulary

Select text on an HTTP or HTTPS page. Click **Translate** to use your default target language, or **▾** to choose a language for this translation. Available targets are Simplified Chinese, Traditional Chinese (Taiwan), English, Japanese, Korean, Spanish, Italian, and French. The **Translate selection** context menu uses your default target. The popup stays in place while you scroll. Click outside it to close it.

Click the speaker icon in the translation popup to hear the original text. To change the voice, see **Read aloud** below.

Click **＋** next to a word or phrase to save its meaning in context, the selected text, and its translation. A **✓** marks a saved example. Different examples of the same word appear together in **Vocabulary**.

## Read aloud

**System voice** is the default. LingoTap uses a matching local voice for the source language. If none is available, it prompts you to install one. This mode needs no speech API key.

For AI-generated audio, open **Settings → Read aloud → Voice**, select **OpenAI · AI-generated voice (Marin)**, and click **Save**. If OpenAI is your translation provider, LingoTap uses its configured API key. With any other provider, enter an OpenAI key in **OpenAI speech API key**. Allow access to the OpenAI API host if Chrome prompts you.

Clicking a speaker in this mode sends the word, passage or example you choose to OpenAI. LingoTap requests the `gpt-4o-mini-tts` model with the `marin` voice. Each request supports up to 4,096 characters and is billed to your OpenAI API account. To switch back, select **System voice** and save.

## Back up your vocabulary

**Export JSON** creates a version 1 backup containing words, contextual meanings, source examples, and translations. **Import JSON** merges entries by word and source text. If an existing entry lacks vocabulary details, an imported entry can supply them. Export a backup before uninstalling if you want to keep your vocabulary.

Settings and API keys are stored locally in the current Chrome profile. The background service worker sends the selected text and any required API credentials to your configured service when you request a translation. Vocabulary backups exclude credentials and settings.

## Verification

The MDN Selection page was tested in a separate Chrome for Testing profile with a local OpenAI-compatible fixture. Tests covered default Chinese translation, a one-time switch to Japanese, switching from English/dark to Simplified Chinese/light, triggering read-aloud, and saving multiple examples of the same word. Importing a backup into an empty vocabulary restored two examples. Importing it again added zero.

The test build had localhost access pre-granted. The distributed build requests host access from Settings. X returned HTTP 403 on the test network. Live X behavior, the native context menu and permission prompt, real-model translation quality, and audible speech still need manual verification.

OpenAI read-aloud was tested with a simulated API response for request routing, key selection, and audio data transfer. Live audio quality still needs a listening test.
