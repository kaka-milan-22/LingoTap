<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="">
</p>

<h1 align="center">LingoTap — Turn everyday browsing into English learning.</h1>

<p align="center">Select a sentence on the page to translate it and hear it read aloud.<br>Save a word with its sentence so you can revisit how it was used.</p>

<p align="center"><a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg">Download for Chrome</a> · <a href="#installation">Installation guide</a> · <a href="#supported-llm-models">Supported models</a> · <a href="PRIVACY.md">Privacy Policy</a></p>

<p align="center"><sub>Desktop Chrome · Manifest V3 · 8 target languages · <a href="LICENSE">MIT License</a></sub></p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

## Interface preview

<p align="center">
  <img src="design/lingotap-overview.png" width="360" alt="LingoTap translating “Drain the node before maintenance” into Chinese and saving “drain” with its example sentence">
</p>

Built with WXT and TypeScript, LingoTap offers eight interface and translation languages. New profiles follow the browser language when supported, with English as the fallback. The initial translation target follows the interface, except that English defaults to Simplified Chinese. Adjust the interface, target and dark theme independently in Settings.

## Installation

### Install the Chrome extension

1. **Download and extract** the [original v1.0.7 ZIP, before localization](https://github.com/kaka-milan-22/LingoTap/releases/download/v1.0.7/lingotap-1.0.7-chrome.zip). Keep the extracted folder where you want Chrome to load it from.
2. **Load the extension.** Open `chrome://extensions`, enable **Developer mode**, and click **Load unpacked**. Choose the folder containing `manifest.json`.
3. **Open Settings.** Pin LingoTap in the extensions menu, click its toolbar icon, then select **Settings**.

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

**System voice** is the default. LingoTap selects a browser voice for the detected source language and region. This mode needs no speech API key.

For AI-generated audio, open **Settings → Read aloud → Voice**, select **OpenAI · Natural (Marin)**, and click **Save**. If OpenAI is your translation provider, LingoTap uses its configured API key. With any other provider, enter an OpenAI key in **OpenAI speech API key**. Allow access to the OpenAI API host if Chrome prompts you.

Clicking the speaker in this mode sends the selected original text to OpenAI. Each request supports up to 4,096 characters and is billed to your OpenAI API account. To switch back, select **System voice** and save.

## Back up your vocabulary

**Export JSON** creates a version 1 backup containing words, contextual meanings, source examples, and translations. **Import JSON** merges entries and skips duplicates based on the word and source text. Export a backup before uninstalling if you want to keep your vocabulary.

Your API key and settings stay in extension storage in the current Chrome profile. The background service worker sends translation requests to your selected provider. Vocabulary backups exclude credentials and settings.

## Verification

The MDN Selection page was tested in a separate Chrome for Testing profile with a local OpenAI-compatible fixture. Tests covered default Chinese translation, a one-time switch to Japanese, switching from English/dark to Simplified Chinese/light, triggering read-aloud, and saving multiple examples of the same word. Importing a backup into an empty vocabulary restored two examples. Importing it again added zero.

The test build had localhost access pre-granted. The distributed build requests host access from Settings. X returned HTTP 403 on the test network. Live X behavior, the native context menu and permission prompt, real-model translation quality, and audible speech still need manual verification.

OpenAI read-aloud was tested with a simulated API response for request routing, key selection, and audio data transfer. Live audio quality still needs a listening test.
