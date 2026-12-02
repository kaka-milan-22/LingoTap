# LingoTap

**English** · [简体中文](README.zh-CN.md)

**Select text, tap to translate.** LingoTap translates selected text right on the page. Explore words and phrases in context, listen to the original text, and save vocabulary along with the sentence and its translation.

LingoTap is a desktop Chrome extension built with WXT, TypeScript, and Manifest V3. It starts with an English interface, Simplified Chinese translations, and a dark theme. You can change each independently in **Settings**.

## Install locally on macOS

1. If you have the extension ZIP, extract it. If you're installing from source, follow **Build from source** below.
2. Open `chrome://extensions`, enable **Developer mode**, and click **Load unpacked**. Select the extracted folder containing `manifest.json`, or select `.output/chrome-mv3` in your project directory. Press **⌘⇧G** in the macOS folder picker to enter the full path.
3. Pin **LingoTap** in Chrome’s extensions menu. Click its toolbar icon to open **Vocabulary**, then open **Settings**.

## Connect a model

Choose **OpenAI**, **Claude (Anthropic)**, or **Gemini (Google)** under **Provider** and enter that provider’s API key. For a compatible gateway or local model server, choose **Custom (OpenAI-compatible)** and enter its API base URL, such as `http://localhost:11434/v1`. LingoTap appends `/chat/completions` for translation. Remote services use HTTPS. Local servers can use HTTP and can leave the API key empty if authentication is optional.

Click **Load Models** and allow access to the API host when Chrome prompts you. Type in **Model** to filter the list, then click a model or use the arrow keys and Enter. Claude and Gemini lists load all pages. Choose a text-generation model for translation. Provider catalogs may also include embedding or audio models. You can enter a model ID manually if your service does not implement `GET /models`.

Click **Test Translation** to translate a sample sentence with the current settings. Click **Save**, then refresh any webpages that were open before installation.

## Translate and collect vocabulary

Select text on an HTTP or HTTPS page. Click **Translate** to use your default target language, or **▾** to choose a language for this translation. Available targets are Simplified Chinese, Traditional Chinese (Taiwan), English, Japanese, Korean, Spanish, Italian, and French. The **Translate selection** context menu uses your default target. Press Esc or click outside the popup to close it.

Click the speaker icon in the translation popup to hear the original text. To change the voice, see **Read aloud** below.

Click **＋** next to a word or phrase to save its meaning in context, the selected text, and its translation. A **✓** marks a saved example. Different examples of the same word appear together in **Vocabulary**.

## Read aloud

**System voice** is the default. LingoTap selects a browser voice for the detected source language and region. This mode needs no speech API key.

For AI-generated audio, open **Settings → Read aloud → Voice**, select **OpenAI · Natural (Marin)**, and click **Save**. If OpenAI is your translation provider, LingoTap uses its configured API key. With any other provider, enter an OpenAI key in **OpenAI speech API key**. Allow access to the OpenAI API host if Chrome prompts you.

Clicking the speaker in this mode sends the selected original text to OpenAI. Each request supports up to 4,096 characters and is billed to your OpenAI API account. To switch back, select **System voice** and save.

## Back up your vocabulary

**Export JSON** creates a version 1 backup containing words, contextual meanings, source examples, and translations. **Import JSON** merges entries and skips duplicates based on the word and source text. Export a backup before uninstalling if you want to keep your vocabulary.

Your API key and settings stay in extension storage in the current Chrome profile. The background service worker sends translation requests to your selected provider. Vocabulary backups exclude credentials and settings.

## Build from source

The project includes an npm lockfile and has been built with Node.js 20.19.5.

```sh
npm ci
npm run check
npm run zip
```

Load the unpacked build from `.output/chrome-mv3`. The distribution archive is `.output/lingotap-1.0.0-chrome.zip`. After rebuilding, click **Reload** on the extension in Chrome and refresh the target webpage.

## Verification

The MDN Selection page was tested in a separate Chrome for Testing profile with a local OpenAI-compatible fixture. Tests covered default Chinese translation, a one-time switch to Japanese, switching from English/dark to Simplified Chinese/light, triggering read-aloud, and saving multiple examples of the same word. Importing a backup into an empty vocabulary restored two examples. Importing it again added zero.

The test build had localhost access pre-granted. The distributed build requests host access from Settings. X returned HTTP 403 on the test network. Live X behavior, the native context menu and permission prompt, real-model translation quality, and audible speech still need manual verification.

OpenAI read-aloud was tested with a simulated API response for request routing, key selection, and audio data transfer. Live audio quality still needs a listening test.
