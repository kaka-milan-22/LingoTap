# LingoTap · Chrome Web Store submission pack

Release candidate v1.0.7. Browser regression tests use fixture responses. Live provider access and Developer Dashboard approval are separate checks.

Build the store ZIP from the current `code` branch with `npm ci` and `npm run zip`. The asset attached to GitHub tag `v1.0.7` predates localization.

Chrome reads each name and summary from the uploaded package. Enter each detailed description in its matching Dashboard locale.

## en · LingoTap – AI Translator & English Vocabulary Builder

Translate selected text with AI, listen to pronunciation and save English words with their original sentences and examples.

**Detailed description**

Select a word or passage on a webpage and click Translate. LingoTap explains how the word is used in that sentence, reads it aloud and lets you save the original sentence, translation and examples for review. You can also translate from the right-click menu.

Choose the interface and translation language separately. Both support English, Simplified Chinese, Traditional Chinese (Taiwan), Japanese, Korean, Spanish, Italian and French. Your vocabulary stays in your Chrome profile and can be exported or restored as JSON.

Use your own OpenAI or Anthropic API key, or connect an OpenAI-compatible gateway or local server. Translation sends selected text to the service you configure. Expanding or saving a word may also send its context. Listen with a matching local voice, or use optional OpenAI speech, which sends the text to OpenAI. Provider fees may apply.

## zh_CN · LingoTap – AI 划词翻译与英语生词本

阅读英文网页时，划词查看语境中的词义，听发音，把单词、原句、译文和例句一起存进生词本。

**Detailed description**

读英文文档时，选中一个词或一段话，点击“翻译”，就能在原网页查看译文和重点词汇在这句话里的意思。也可以用右键菜单翻译。点击喇叭听发音，点 ＋ 把单词、原句、译文和例句一起存进生词本。

界面和翻译目标语言可独立设置，均支持简体中文、繁体中文（台湾）、英语、日语、韩语、西班牙语、意大利语和法语。生词本保存在当前 Chrome 个人资料中，支持 JSON 导入和导出。

翻译需要自备 OpenAI 或 Anthropic API Key，或连接兼容 OpenAI 的网关或本地服务。选中文字会在请求翻译时发给你配置的服务，展开释义或收藏时也可能发送原文上下文。可使用匹配的本地语音朗读。若启用 OpenAI 朗读，朗读内容会发送至 OpenAI。服务商可能按用量收费。

## zh_TW · LingoTap – AI 劃詞翻譯與英文單字本

閱讀英文網頁時，選取文字查看詞義、聆聽發音，並將單字、原句、翻譯和例句一起存入單字本。

**Detailed description**

閱讀英文網頁時，選取單字或段落，按一下「翻譯」就能查看譯文和單字在句中的意思，也可以使用右鍵選單翻譯。按喇叭聽發音，按 ＋ 將單字、原句、譯文和例句一起存入單字本。

介面與翻譯語言可分開設定，均支援繁體中文（台灣）、簡體中文、英文、日文、韓文、西班牙文、義大利文及法文。單字本保存在 Chrome 個人資料中，可匯出或匯入 JSON。

請自備 OpenAI 或 Anthropic API 金鑰，或連接相容於 OpenAI 的閘道或本機服務。翻譯時會將選取的文字傳送給指定的服務，展開或儲存單字時也可能傳送上下文。可使用相符的本機語音朗讀。選用 OpenAI 語音時，朗讀內容會傳送至 OpenAI。服務供應商可能收費。

## ja · LingoTap – AI 翻訳と英単語帳

ウェブページで選択した英文をその場で翻訳。文脈に合った意味や発音を確認し、原文や例文と一緒に英単語を保存できます。

**Detailed description**

ウェブページで英単語や文章を選択し、「翻訳」をクリックすると、その文での意味を確認できます。右クリックからも翻訳できます。発音を聞いたり、原文や訳文、例文と一緒に単語を保存したりできます。

表示言語と翻訳先は個別に設定できます。日本語、英語、中国語（簡体字・繁体字）、韓国語、スペイン語、イタリア語、フランス語に対応。単語帳は Chrome プロフィールに保存され、JSON 形式で書き出しと復元ができます。

OpenAI または Anthropic の API キーを用意するか、OpenAI 互換のゲートウェイやローカルサーバーに接続してください。翻訳時には選択した文章が、単語の詳細表示や保存時には文脈も設定先に送信される場合があります。読み上げには対応するローカル音声を使えます。OpenAI 音声を選ぶと読み上げる文章が OpenAI に送信されます。サービスの利用料が発生する場合があります。

## ko · LingoTap – AI 번역과 영어 단어장

웹페이지에서 영어 문장을 선택해 번역하고 문맥에 맞는 뜻과 발음을 확인하세요. 원문과 예문을 단어장에 함께 저장할 수 있습니다.

**Detailed description**

웹페이지에서 영어 단어나 문장을 선택하고 ‘번역’을 누르면 문맥에 맞는 뜻을 확인할 수 있습니다. 마우스 오른쪽 버튼 메뉴에서도 번역할 수 있습니다. 발음을 듣고 원문, 번역, 예문과 함께 단어를 저장해 복습하세요.

화면 언어와 번역 언어를 따로 설정하세요. 한국어, 영어, 중국어 간체 및 번체(대만), 일본어, 스페인어, 이탈리아어, 프랑스어를 지원합니다. 단어장은 Chrome 프로필에 저장되며 JSON으로 내보내거나 복원할 수 있습니다.

개인 OpenAI 또는 Anthropic API 키를 입력하거나 OpenAI 호환 게이트웨이 또는 로컬 서버에 연결하세요. 번역 시 선택한 글을 설정한 서비스로 전송하며, 단어를 펼치거나 저장할 때 문맥도 전송할 수 있습니다. 해당 언어의 로컬 음성을 이용하거나 OpenAI 음성을 선택할 수 있습니다. 후자는 읽을 내용을 OpenAI에 보냅니다. 서비스 이용료가 발생할 수 있습니다.

## es · LingoTap – Traductor con IA y vocabulario de inglés

Traduce el texto seleccionado, escucha la pronunciación y guarda palabras en inglés con sus frases originales y ejemplos.

**Detailed description**

Selecciona una palabra o un párrafo y pulsa «Traducir» para ver su significado en contexto sin salir de la página. También puedes usar el menú contextual. Escucha la pronunciación y guarda la palabra con la frase original, su traducción y ejemplos para repasarla.

Elige por separado el idioma de la interfaz y el de destino. Hay ocho opciones: español, inglés, chino simplificado, chino tradicional (Taiwán), japonés, coreano, italiano y francés. El vocabulario se guarda en tu perfil de Chrome y se puede exportar o restaurar en JSON.

Usa tu propia clave de API de OpenAI o Anthropic, o conecta una pasarela o servidor local compatible con OpenAI. Al traducir, se envía la selección al servicio configurado. Al ampliar o guardar una palabra también se puede enviar el contexto. Usa una voz local compatible o la voz opcional de OpenAI, que envía el texto a OpenAI. El proveedor puede cobrar por el uso.

## it · LingoTap – Traduttore IA e vocabolario inglese

Traduci il testo selezionato, ascolta la pronuncia e salva le parole inglesi con le frasi originali ed esempi.

**Detailed description**

Seleziona una parola o un brano e fai clic su «Traduci» per scoprire il significato nel contesto della frase. Puoi anche usare il menu contestuale. Ascolta la pronuncia e salva la parola con la frase originale, la traduzione e gli esempi per il ripasso.

Scegli separatamente la lingua dell’interfaccia e quella di destinazione tra italiano, inglese, cinese semplificato, cinese tradizionale (Taiwan), giapponese, coreano, spagnolo e francese. Il vocabolario rimane nel profilo Chrome e si può esportare o ripristinare in formato JSON.

Usa la tua chiave API OpenAI o Anthropic oppure collega un gateway o un server locale compatibile con OpenAI. La traduzione invia il testo selezionato al servizio configurato. Aprire o salvare una parola può inviare anche il contesto. Puoi usare una voce locale compatibile o la voce facoltativa di OpenAI, che invia il testo a OpenAI. Il servizio può essere a pagamento.

## fr · LingoTap – Traduction IA et vocabulaire anglais

Traduisez une sélection, écoutez la prononciation et enregistrez les mots anglais avec leur phrase d’origine et des exemples.

**Detailed description**

Sélectionnez un mot ou un passage et cliquez sur « Traduire » pour en comprendre le sens dans la phrase. La traduction est aussi accessible par clic droit. Écoutez la prononciation et enregistrez le mot avec sa phrase d’origine, sa traduction et des exemples pour le réviser.

Choisissez séparément la langue de l’interface et la langue cible parmi le français, l’anglais, le chinois simplifié, le chinois traditionnel (Taïwan), le japonais, le coréen, l’espagnol et l’italien. Votre vocabulaire reste dans votre profil Chrome et peut être exporté ou restauré au format JSON.

Utilisez votre clé API OpenAI ou Anthropic, ou connectez une passerelle ou un serveur local compatible avec OpenAI. La traduction transmet la sélection au service configuré. Afficher ou enregistrer un mot peut également transmettre son contexte. Utilisez une voix locale compatible ou la voix facultative d’OpenAI, qui envoie le texte à OpenAI. Des frais peuvent s’appliquer.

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
| Translate or choose the context-menu action | Background worker sends selected text, model and a prompt that includes the target language to OpenAI, Anthropic or the configured OpenAI-compatible host. OpenAI uses Chat Completions with a conditional Responses fallback. Only the fallback explicitly sets store:false, which is not a guarantee of zero retention. |
| Expand meanings or save a word | Vocabulary details can send original text, selected term and contextual meaning to the model. Saving may first request those details. The word, contextual source, translation and generated details are stored locally. |
| Load Models / Test | Load Models sends an authenticated model catalog request and no page text. Test sends the fixed sentence “The network connection is stable.” Save requests host access and writes settings without calling the provider. |
| System voice | The extension selects a matching localService voice. When none is available it stops playback and prompts the user to install a local voice. |
| OpenAI voice | Sends words, original passages or examples chosen for playback, including text in the vocabulary book, to https://api.openai.com/v1/audio/speech. Uses the OpenAI translation key when selected, otherwise a separate OpenAI speech key. Returns MP3 for playback. No microphone capture or persistent audio storage was found. |
| Local settings and vocabulary | chrome.storage.local, not chrome.storage.sync. Background restricts local storage access to trusted extension contexts and passes only UI preferences to the content script. No app-layer encryption of stored API keys. JSON backup contains vocabulary, source text and translations, without credentials or configuration. Import/Export is local. |

## Submission assets and reviewer instructions

Store icon (128 × 128) and inline translation screenshot (1280 × 800, opaque PNG): [icon](../public/icon/128.png) · [screenshot](store/inline-translation.png). The screenshot uses the bundled translation overlay with sample text and a fixture response.

Open Settings, select a provider authorized to process the sample text, enter a model ID and any required API key, grant host access, and save. Select a sentence on an HTTP or HTTPS page, click Translate, expand a word, and save it. Open Vocabulary from the toolbar to inspect the saved example. System voice needs an installed local voice for the source language. Supply working reviewer access through the private Dashboard channel if required.

## Open distribution questions


Verify the live provider and reviewer setup, then complete the publisher account, privacy fields and distribution settings in the Developer Dashboard.

## Sources

- [Manifest config](https://github.com/kaka-milan-22/LingoTap/blob/code/wxt.config.ts) · [Content script](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/content.ts) · [Background](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/background.ts) · [API client](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/model.ts) · [Endpoint validation](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/common.ts) · [Voice selection](https://github.com/kaka-milan-22/LingoTap/blob/code/lib/voice.ts) · [Settings](https://github.com/kaka-milan-22/LingoTap/blob/code/entrypoints/options/main.ts)
- [CWS policies](https://developer.chrome.com/docs/webstore/program-policies/policies) · [Privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) · [Review process](https://developer.chrome.com/docs/webstore/review-process) · [Listing and asset sizes](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Registration](https://developer.chrome.com/docs/webstore/register/)
- [OpenAI text-to-speech disclosure](https://developers.openai.com/api/docs/guides/text-to-speech) · [Web Speech localService](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisVoice/localService)
