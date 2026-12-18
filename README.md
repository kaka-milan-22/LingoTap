<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="">
</p>

<h1 align="center">Free AI Translation. No API Key Required. Learn English While You Browse.</h1>

<p align="center">Select a sentence on the page to translate it and hear it read aloud.<br>Save a word with its sentence so you can revisit how it was used.</p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Official website</a> · <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg">Install from Chrome Web Store</a> · <a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme#demo">Interactive demo</a> · <a href="https://lingotap.kakacn.com/guides/how-to-use-lingotap/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Documentation</a> · <a href="https://lingotap.kakacn.com/guides/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Learning guides</a> · <a href="https://lingotap.kakacn.com/privacy/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">Privacy policy</a> · <a href="https://github.com/kaka-milan-22/LingoTap/issues">Report an issue</a></p>

<p align="center"><sub>Desktop Chrome · Manifest V3 · 8 target languages · <a href="LICENSE">MIT License</a></sub></p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

## Interface preview

<p align="center">
  <img src="docs/store/screenshots/en/01-local.png" width="720" alt="A selected passage with local translation, source audio and vocabulary controls">
</p>

Built with WXT and TypeScript, LingoTap offers eight interface languages including Thai and eight translation targets. New profiles follow the browser language when supported, with English as the fallback. The initial translation target follows the interface, except that English defaults to Simplified Chinese. Adjust the interface, target and dark theme independently in Settings.

## Installation

### Install the Chrome extension

Install LingoTap from the [Chrome Web Store](https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg) and pin it in the extensions menu. Check the installed version beside LingoTap in Settings or Vocabulary.

This guide covers v1.1.2. Check your version in Settings. Earlier builds may require a key. Chrome Local AI requires desktop Chrome 138 or later and a supported device and language pair. The first download requires a connection. Once the models are ready, translation can work offline on supported pages.

### Build from source

The project includes an npm lockfile and has been built with Node.js 20.19.5.

```sh
npm ci
npm run check
npm run zip
```

Load the unpacked build from `.output/chrome-mv3`. The distribution archive is `.output/lingotap-1.1.2-chrome.zip`. After rebuilding, click **Reload** on the extension in Chrome and refresh the target webpage.

The extension restricts credential access to trusted extension contexts and checks the sender and payload of extension messages. See the [changelog](CHANGELOG.md).

## First translation

New installs use Chrome Local AI on supported desktop Chrome devices. Select a sentence on an HTTPS page and click Translate. Chrome may download language models and ask you to click again. Local mode suggests words and phrases with basic translations. Choose BYOK for explanations in context.

### Cloud AI (BYOK)

Local translation is free. Cloud AI (BYOK) uses your own API key and may incur charges.

1. Choose **Cloud AI** in Settings. Select your **Provider** and enter its API key. For **Custom (OpenAI-compatible)**, also enter the API base URL. You can leave the key empty for a local service that allows unauthenticated requests.
2. Click **Load Models**, allow access to the API host when prompted, and review the preselected text model in the newest-first list. LingoTap uses dates, then version hints when dates are missing. You can also type a model ID. Cloud AI requires a model before testing, saving or translating.
3. Click **Test Translation**, then **Save**. Refresh an open webpage, select a sentence, and click **Translate**.

## Supported LLM models

| Provider in Settings | Translation models | API used |
| --- | --- | --- |
| OpenAI | GPT text models available to your key. The initial model ID is `gpt-4o-mini`. | Chat Completions, with a Responses API retry when the service reports an endpoint mismatch |
| Claude (Anthropic) | Claude Haiku, Sonnet, and Opus models available to your key | Messages API |
| [Google Gemini](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | `https://generativelanguage.googleapis.com/v1beta` · generateContent / streamGenerateContent |
| [Grok (xAI)](https://console.x.ai/team/default/api-keys) | `grok-4.7` | `https://api.x.ai/v1` |
| [OpenRouter](https://openrouter.ai/settings/keys) | `openai/gpt-4o-mini` | `https://openrouter.ai/api/v1` |
| [DeepSeek](https://platform.deepseek.com/api_keys) | `deepseek-flash` | `https://api.deepseek.com` |
| [Qwen (Alibaba Cloud)](https://www.alibabacloud.com/help/en/model-studio/get-api-key) | `qwen3.8-flash` | `https://{workspace}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1` |
| [Kimi (Moonshot AI)](https://platform.kimi.ai/docs/get-your-api-key) | `kimi-k3.1-pro` | `https://api.moonshot.ai/v1` |
| [MiniMax](https://platform.minimax.io/user-center/basic-information/interface-key) | `MiniMax-M3.1-Flash` | `https://api.minimax.io/v1` |
| [Hunyuan (TokenHub)](https://cloud.tencent.com/document/product/1823/130090) | `hy4` | `https://tokenhub.tencentmaas.com/v1` |
| Custom (OpenAI-compatible) | Text models served by a compatible gateway or local server | Chat Completions at the configured base URL, e.g. `http://localhost:11434/v1` |

**Load Models** reads the provider’s catalog using your key. Pick a model that generates text and can return the requested JSON. Catalogs can also contain embedding and audio models. If a gateway omits `GET /models`, enter its model ID manually. Remote custom endpoints use HTTPS. HTTP is supported for loopback addresses only (`localhost`, `127.0.0.1`, and `[::1]`).

For Qwen use the workspace URL and key from the same region (Singapore or Beijing). Enter the model ID manually for MiniMax. OpenRouter may route requests to other services. Check permissions and pricing before testing.

Use Google AI Studio to create your own key. Select Google Gemini, enter the key and test a text model. Check eligibility (18+, professional or business use) and regional billing rules. Unpaid inputs and outputs may be reviewed by people and used to improve products. Avoid sensitive data. [Google](https://ai.google.dev/gemini-api/terms)

## Translate and collect vocabulary

Select text on an HTTP or HTTPS page. Click **Translate** to use your default target language, or **▾** to choose a language for this translation. Available targets are Simplified Chinese, English, Japanese, Korean, Spanish, Italian, Thai, and French. The **Translate selection** context menu uses your default target. The popup stays in place while you scroll. Click outside it to close it.

In **Settings**, click the sort icon beside **Default Target Language**. Drag a language or press ↑ or ↓ on a focused row. The order saves automatically and updates the **▾** menu without changing your default language. To move the translation popup, drag the bar at the top. Double-click the bar to reset its position.

Click the speaker icon in the translation popup to hear the original text. To change the voice, see **Read aloud** below.

In BYOK mode, expand a word or phrase to see additional meanings and translated examples. Click **＋** to save the vocabulary details, selected text, and translation. A **✓** marks a saved example. Different examples of the same word appear together in **Vocabulary**. Choose **Delete word** to remove the word and all its examples, including those hidden by a search. Mark a term as mastered to hide matching local suggestions for that language. Choose Review again to restore them.

## Read aloud

**System voice** is the default. LingoTap uses a matching local voice for the source language. If none is available, it asks you to install one. This mode needs no speech API key.

In BYOK mode, for AI-generated audio, open **Settings → Read aloud → Voice**, select **OpenAI · AI-generated voice (Marin)**, and click **Save**. If OpenAI is your translation provider, LingoTap uses its configured API key. With any other provider, enter an OpenAI key in **OpenAI speech API key**. Allow access to the OpenAI API host if Chrome prompts you.

Clicking a speaker in this mode sends the text you choose to hear, such as a passage, word, or example, to OpenAI. Each request supports up to 4,096 characters and is billed to your OpenAI API account. To switch back, select **System voice** and save.

## Back up your vocabulary

**Export JSON** creates a version 1 backup of saved vocabulary, including context, translations, and any saved pronunciation or additional examples. **Import JSON** merges entries by word and source text, filling in missing vocabulary details when available. Export a backup before uninstalling if you want to keep your vocabulary.

Your API key and settings stay in extension storage in the current Chrome profile. In BYOK mode, the background service worker sends translation requests to your selected provider. Vocabulary backups exclude credentials and settings.

## Verification

[v1.1.2](CHANGELOG.md)

```sh
npm test
npm run zip
node tests/local-poc.mjs --prepare
node tests/real-extension.mjs --prepare --measure --extended
node tests/real-extension.mjs --double
node tests/real-extension.mjs --gemini
# Requires .output/lingotap-1.0.8-chrome.zip
node tests/real-extension.mjs --upgrade
```
