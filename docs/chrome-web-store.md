# LingoTap · Chrome Web Store submission pack

LingoTap v1.1.0. Local tests use Chrome’s built-in models. Cloud tests use fixtures. Live provider access and Developer Dashboard approval are separate checks.

Build the store ZIP from the current `code` branch with `npm ci` and `npm run zip`. The asset attached to GitHub tag `v1.0.7` predates localization.

Chrome reads each name and summary from the uploaded package. Enter each detailed description in its matching Dashboard locale.

## en · LingoTap – AI Translator & English Vocabulary Builder

Translate selected text with AI, listen to pronunciation and save English words with their original sentences and examples.

**Detailed description**

Learn English as you read in Chrome. Translate on your device, listen with a local voice and save keywords with their sentences.

New installs use Chrome Local AI on supported desktop Chrome devices. Select a sentence on an HTTPS page and click Translate. Chrome may download language models and ask you to click again. Local mode suggests words and phrases with basic translations. Choose BYOK for explanations in context.

Local translation is free. Cloud AI (BYOK) uses your own API key and may incur charges. Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

LingoTap does not log browsing history. Local translation and keyword discovery run on your device. In BYOK mode, your provider receives the selection. Vocabulary requests can include the source and meaning. LingoTap omits the page URL and title. Listen to the original or a word with an installed local voice. In cloud mode, optional OpenAI speech sends the text to OpenAI.

Choose English, Simplified Chinese, Thai, Japanese, Korean, Spanish, Italian or French for the interface. Translation targets are independent. Export JSON from Vocabulary to keep words, meanings and examples. Import JSON merges by word and source text. Backups exclude keys and settings.

New in 1.1.0 — On-device translation, local keywords, speech controls, eight more BYOK providers and a Thai interface. Upgrades keep your provider and vocabulary.

## zh_CN · LingoTap – AI 划词翻译与英语生词本

阅读英文网页时，划词查看语境中的词义，听发音，把单词、原句、译文和例句一起存进生词本。

**Detailed description**

在 Chrome 里边读网页边学英语。在设备上翻译选中文字，听本地语音朗读，把关键词和原句一起收藏。

在支持的桌面版 Chrome 上，新安装默认使用 Chrome Local AI。打开 HTTPS 网页，选中句子并点击翻译。首次使用时 Chrome 可能需要下载语言模型，按提示再次点击即可。 本地模式提供关键词、短语和基础译义。需要语境分析时可选择 BYOK。

本地翻译免费。Cloud AI（BYOK）使用你自己的 API Key，服务商可能按用量收费。 Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

LingoTap 不记录浏览历史。本地翻译和关键词提取在设备上完成。使用 BYOK 时，服务商会收到选中文字，查询词义时还可能收到原文和释义。扩展不附加网页 URL 或标题。 使用已安装的本地语音朗读原文和单词。云端模式可选 OpenAI 朗读，待朗读文本会发给 OpenAI。

界面支持简体中文、英语、泰语、日语、韩语、西班牙语、意大利语和法语。翻译目标可独立设置。 在生词本导出 JSON 可保留单词、释义和例句。导入时按单词与原文合并，不含密钥或设置。

1.1.0 新增设备端翻译、本地关键词提取、朗读控制、八个 BYOK 服务商和泰语界面。升级保留原有服务商和生词本。

## th · LingoTap – แปลภาษาด้วย AI และจดศัพท์อังกฤษ

เลือกข้อความบนเว็บเพื่อแปลด้วย AI ฟังเสียงอ่าน และบันทึกคำศัพท์ภาษาอังกฤษพร้อมประโยคต้นฉบับและตัวอย่างการใช้

**Detailed description**

ฝึกภาษาอังกฤษระหว่างอ่านเว็บใน Chrome เลือกข้อความเพื่อแปลในเครื่อง ฟังเสียงอ่าน และเก็บคำศัพท์พร้อมประโยคต้นฉบับ

เมื่อติดตั้งใหม่บน Chrome สำหรับคอมพิวเตอร์ที่รองรับ ระบบจะใช้ Chrome Local AI เป็นค่าเริ่มต้น เลือกประโยคบนหน้า HTTPS แล้วกดแปล ครั้งแรก Chrome อาจดาวน์โหลดโมเดลภาษาและขอให้กดอีกครั้ง โหมดในเครื่องแนะนำคำและวลีพร้อมคำแปลเบื้องต้น หากต้องการคำอธิบายตามบริบทให้เลือก BYOK

แปลในเครื่องฟรี ส่วน Cloud AI (BYOK) ใช้ API Key ของคุณเองและอาจมีค่าบริการ Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

LingoTap ไม่บันทึกประวัติการท่องเว็บ การแปลและค้นหาคำสำคัญในโหมดท้องถิ่นทำในเครื่อง เมื่อใช้ BYOK ผู้ให้บริการจะได้รับข้อความที่เลือก การค้นความหมายอาจส่งต้นฉบับและคำแปลด้วย ส่วนขยายไม่แนบ URL หรือชื่อหน้าเว็บ ใช้เสียงที่ติดตั้งในเครื่องเพื่อฟังต้นฉบับหรือคำศัพท์ หากเลือกเสียง OpenAI ในโหมดคลาวด์ ข้อความที่จะอ่านจะถูกส่งไปยัง OpenAI

เลือกภาษาเมนูได้ 8 ภาษา ได้แก่ ไทย อังกฤษ จีนตัวย่อ ญี่ปุ่น เกาหลี สเปน ฝรั่งเศส และอิตาลี ตั้งภาษาปลายทางแยกได้ทั้ง 8 ภาษานี้ กดส่งออก JSON ในสมุดคำศัพท์เพื่อเก็บคำ ความหมาย และตัวอย่าง เมื่อนำเข้าระบบจะรวมรายการตามคำและข้อความต้นฉบับ ไฟล์สำรองไม่รวมคีย์และการตั้งค่า

เวอร์ชัน 1.1.0 เพิ่มการแปลและค้นหาคำสำคัญในเครื่อง ปุ่มควบคุมเสียง ผู้ให้บริการ BYOK อีก 8 ราย และเมนูภาษาไทย เมื่ออัปเดตจะยังคงผู้ให้บริการเดิมและสมุดคำศัพท์ไว้

## ja · LingoTap – AI 翻訳と英単語帳

ウェブページで選択した英文をその場で翻訳。文脈に合った意味や発音を確認し、原文や例文と一緒に英単語を保存できます。

**Detailed description**

Chrome でウェブを読みながら英語を学習。選んだ文を端末で翻訳し、音声で聞いて、重要語を原文と一緒に保存できます。

対応するパソコン版 Chrome に新規インストールすると Chrome Local AI が選ばれます。HTTPS ページで文を選択して翻訳をクリックします。初回は言語モデルのダウンロード後にもう一度クリックを求められる場合があります。 端末では重要な単語やフレーズと基本訳を表示します。文脈に応じた解説には BYOK を選びます。

端末での翻訳は無料です。Cloud AI（BYOK）ではご自身の API キーを使い、料金が発生する場合があります。 Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

閲覧履歴は記録しません。ローカル翻訳と重要語の抽出は端末で行います。BYOK では選択範囲が、語義の取得時には原文や意味も提供元に送られる場合があります。ページの URL やタイトルは添付しません。 端末の音声で原文と単語を読み上げます。クラウドで OpenAI 音声を選ぶと読み上げる文が OpenAI に送信されます。

表示言語は日本語、英語、簡体字中国語、タイ語、韓国語、スペイン語、イタリア語、フランス語です。翻訳先は個別に設定できます。 単語帳を JSON で書き出すと語義と例文も保存できます。読み込み時は単語と原文で統合します。キーと設定は含みません。

1.1.0 で端末翻訳、重要語の抽出、音声操作、8 社の BYOK、タイ語表示を追加。更新時も提供元と単語帳は保持されます。

## ko · LingoTap – AI 번역과 영어 단어장

웹페이지에서 영어 문장을 선택해 번역하고 문맥에 맞는 뜻과 발음을 확인하세요. 원문과 예문을 단어장에 함께 저장할 수 있습니다.

**Detailed description**

Chrome에서 웹을 읽으며 영어를 배우세요. 기기에서 선택한 문장을 번역하고 발음을 듣고 단어를 원문과 함께 저장하세요.

지원되는 데스크톱 Chrome에 처음 설치하면 Chrome Local AI가 기본값입니다. HTTPS 페이지에서 문장을 선택하고 번역을 누르세요. 처음에는 Chrome이 언어 모델을 다운로드하고 다시 클릭하도록 요청할 수 있습니다. 로컬 모드에서는 단어와 구문의 기본 번역을 제공합니다. 문맥에 맞는 설명이 필요하면 BYOK를 선택하세요.

기기 내 번역은 무료입니다. Cloud AI(BYOK)는 본인의 API 키를 사용하며 요금이 부과될 수 있습니다. Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

방문 기록은 저장하지 않습니다. 로컬 번역과 키워드 추출은 기기에서 실행됩니다. BYOK에서는 선택한 텍스트가 제공업체로 전송되며 뜻을 조회할 때 원문과 의미도 전송될 수 있습니다. 페이지 URL과 제목은 첨부하지 않습니다. 설치된 로컬 음성으로 원문과 단어를 읽습니다. 클라우드에서 OpenAI 음성을 선택하면 읽을 텍스트가 OpenAI로 전송됩니다.

화면 언어는 한국어, 영어, 중국어 간체, 태국어, 일본어, 스페인어, 이탈리아어, 프랑스어를 지원합니다. 번역 언어는 별도로 설정할 수 있습니다. 단어장에서 JSON을 내보내면 단어와 뜻, 예문을 보관할 수 있습니다. 가져올 때는 단어와 원문을 기준으로 병합하며 키와 설정은 제외합니다.

1.1.0에서 기기 내 번역, 키워드 추출, 음성 제어, BYOK 제공업체 8곳과 태국어 UI가 추가되었습니다. 업데이트 후에도 제공업체와 단어장이 유지됩니다.

## es · LingoTap – Traductor con IA y vocabulario de inglés

Traduce el texto seleccionado, escucha la pronunciación y guarda palabras en inglés con sus frases originales y ejemplos.

**Detailed description**

Aprende inglés mientras lees en Chrome. Traduce en tu dispositivo, escucha la pronunciación y guarda palabras con su frase original.

En equipos compatibles, Chrome Local AI viene activado al instalar la extensión. Selecciona una frase en una página HTTPS y pulsa Traducir. Chrome puede descargar modelos y pedirte otro clic la primera vez. El modo local propone palabras y expresiones con traducciones básicas. Elige BYOK para obtener explicaciones en contexto.

La traducción local es gratuita. Cloud AI (BYOK) usa tu propia clave de API y puede generar cargos. Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

No guardamos el historial. La traducción local y la detección de palabras clave se ejecutan en tu dispositivo. Con BYOK, el proveedor recibe la selección y puede recibir el original y la definición al consultar palabras. No adjuntamos la URL ni el título. Una voz instalada lee el original o una palabra. Si activas la voz de OpenAI en la nube, el texto se envía a OpenAI.

La interfaz está disponible en español, inglés, chino simplificado, tailandés, japonés, coreano, italiano y francés. El idioma de destino se elige por separado. Exporta el vocabulario a JSON para conservar significados y ejemplos. La importación combina las entradas por palabra y texto original, sin claves ni ajustes.

La versión 1.1.0 añade traducción y palabras clave en el dispositivo, controles de voz, ocho proveedores BYOK y una interfaz en tailandés. Conserva tu proveedor y vocabulario al actualizar.

## it · LingoTap – Traduttore IA e vocabolario inglese

Traduci il testo selezionato, ascolta la pronuncia e salva le parole inglesi con le frasi originali ed esempi.

**Detailed description**

Impara l’inglese leggendo in Chrome. Traduci sul dispositivo, ascolta la pronuncia e salva le parole con la frase originale.

Sui computer compatibili, le nuove installazioni usano Chrome Local AI. Seleziona una frase in una pagina HTTPS e premi Traduci. Al primo uso Chrome può scaricare i modelli e chiedere un altro clic. In locale trovi parole ed espressioni con una traduzione di base. Per spiegazioni contestuali scegli BYOK.

La traduzione locale è gratuita. Cloud AI (BYOK) usa la tua chiave API e può comportare costi. Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

La cronologia non viene registrata. La traduzione locale e la ricerca di parole chiave avvengono sul dispositivo. Con BYOK il fornitore riceve la selezione e può ricevere testo e significato per le voci di vocabolario. URL e titolo della pagina non vengono allegati. Una voce locale installata legge il testo originale o una parola. Se attivi la voce OpenAI in modalità cloud, il testo viene inviato a OpenAI.

Per l’interfaccia scegli italiano, inglese, cinese semplificato, thailandese, giapponese, coreano, spagnolo o francese. La lingua di destinazione si imposta separatamente. Esporta il vocabolario in JSON per conservare significati ed esempi. L’importazione unisce le voci per parola e testo originale, senza chiavi né impostazioni.

La versione 1.1.0 aggiunge traduzione e parole chiave locali, controlli vocali, otto fornitori BYOK e interfaccia in thailandese. L’aggiornamento mantiene fornitore e vocabolario.

## fr · LingoTap – Traduction IA et vocabulaire anglais

Traduisez une sélection, écoutez la prononciation et enregistrez les mots anglais avec leur phrase d’origine et des exemples.

**Detailed description**

Apprenez l’anglais en lisant dans Chrome. Traduisez sur votre appareil, écoutez les mots et enregistrez-les avec leur phrase d’origine.

Sur ordinateur compatible, Chrome Local AI est activé à la première installation. Sélectionnez une phrase sur une page HTTPS et cliquez sur Traduire. Chrome peut télécharger les modèles et demander un second clic. Le mode local propose des mots et expressions avec une traduction simple. Choisissez BYOK pour les explications en contexte.

La traduction locale est gratuite. Cloud AI (BYOK) utilise votre propre clé API et peut entraîner des frais. Cloud AI (BYOK) · OpenAI, Claude, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub), Custom (OpenAI-compatible).

L’historique de navigation n’est pas enregistré. La traduction locale et le repérage des mots se font sur l’appareil. En mode BYOK, le fournisseur reçoit la sélection et peut recevoir le texte source et le sens pour le vocabulaire. L’URL et le titre ne sont pas joints. Une voix locale installée lit le texte original ou un mot. En mode cloud, si vous activez la voix OpenAI, le texte à lire est transmis à OpenAI.

L’interface est disponible en français, anglais, chinois simplifié, thaï, japonais, coréen, espagnol et italien. La langue cible se règle séparément. Exportez le vocabulaire en JSON pour conserver les sens et les exemples. L’importation fusionne les entrées par mot et texte source, sans clés ni réglages.

La version 1.1.0 ajoute la traduction et les mots clés sur l’appareil, des commandes vocales, huit fournisseurs BYOK et une interface en thaï. La mise à jour conserve votre fournisseur et votre vocabulaire.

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
| Chrome Local AI | Chrome downloads required components. Detection, translation and keyword selection run on device. No cloud fallback. |
| BYOK translation | Background worker sends selected text, model and a prompt that includes the target language to OpenAI, Anthropic, Google Gemini, Grok (xAI), OpenRouter, DeepSeek, Qwen (Alibaba Cloud), Kimi (Moonshot AI), MiniMax, Hunyuan (TokenHub) or the configured OpenAI-compatible host. Gemini uses native generateContent or streamGenerateContent. OpenAI uses Chat Completions with a conditional Responses fallback. Only the fallback explicitly sets store:false, which is not a guarantee of zero retention. |
| BYOK meanings or save a word | Vocabulary details can send original text, selected term and contextual meaning to the model. Saving may first request those details. The word, contextual source, translation and generated details are stored locally. |
| Load Models / Test | Load Models sends an authenticated model catalog request and no page text. Test sends the fixed sentence “The network connection is stable.” Save requests host access and writes settings without calling the provider. |
| System voice | The extension selects a matching localService voice. When none is available it stops playback and prompts the user to install a local voice. |
| OpenAI voice | Sends words, original passages or examples chosen for playback, including text in the vocabulary book, to https://api.openai.com/v1/audio/speech. Uses the OpenAI translation key when selected, otherwise a separate OpenAI speech key. Returns MP3 for playback. No microphone capture or persistent audio storage was found. |
| Local settings and vocabulary | chrome.storage.local, not chrome.storage.sync. Background restricts local storage access to trusted extension contexts and passes only UI preferences to the content script. No app-layer encryption of stored API keys. JSON backup contains vocabulary, source text and translations, without credentials or configuration. Import/Export is local. |

## Submission assets and reviewer instructions

[Store icon](../public/icon/128.png) · [Screenshots by locale](store/screenshots/) · 1280 × 800 PNG. The article is synthetic. The installed ZIP generated the translations and vocabulary with Chrome Local AI. Cloud settings show an empty key.

Promotional assets include the [small promo tile](store/promotional/small.png) (440 × 280) and the [marquee promo tile](store/promotional/marquee.png) (1400 × 560). The local build archive is `.output/lingotap-1.1.0-chrome.zip`.

Open the [offline preview](store/preview.html) from a local checkout. Run `uv run --no-project docs/store/tools/preview.py` from the repository root to validate the artwork and rebuild the preview after editing this listing. The Simplified Chinese listing uses Chrome locale `zh_CN` and screenshot directory `zh`.

Run `node docs/store/tools/capture.mjs` to regenerate the five screenshots per locale and refresh the preview. For one locale, use `node docs/store/tools/capture.mjs .output/lingotap-1.1.0-chrome.zip th`. Capture checks the reviewed ZIP’s SHA-256, uses Chrome Stable to download models in a temporary profile and loads the extension in Playwright Chromium. The English article is translated into the interface language, with Simplified Chinese as the target for English. Promotional tiles are maintained separately.

On a compatible Chrome desktop, select an English sentence on HTTPS and click Translate. Allow model downloads, save a keyword and open Vocabulary. For optional cloud features, open Settings, select Cloud AI, choose a provider authorized to process the sample text, enter a model ID and any required API key, grant host access, and save. Select a sentence on an HTTP or HTTPS page, click Translate, expand a word, and save it. Open Vocabulary from the toolbar to inspect the saved example. System voice needs an installed local voice for the source language. Supply working reviewer access through the private Dashboard channel if required.

## Open distribution questions


Verify the live provider and reviewer setup, then complete the publisher account, privacy fields and distribution settings in the Developer Dashboard.

## Sources

- [Manifest config](https://github.com/kaka-milan-22/LingoTap/blob/code/wxt.config.ts) · [Content script](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/content.ts) · [Background](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/background.ts) · [API client](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/model.ts) · [Endpoint validation](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/common.ts) · [Voice selection](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/voice.ts) · [Settings](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/options/main.ts)
- [CWS policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) · [Review process](https://developer.chrome.com/docs/webstore/review-process) · [Listing and asset sizes](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Registration](https://developer.chrome.com/docs/webstore/register/)
- [OpenAI text-to-speech disclosure](https://developers.openai.com/api/docs/guides/text-to-speech) · [Web Speech localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
