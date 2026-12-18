<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="">
</p>

<h1 align="center">LingoTap · 免费 AI 翻译，无需 API Key，边浏览边学英语</h1>

<p align="center">在网页上选中一句话，查看译文，听原文发音。<br>把生词和例句一起收藏，下次复习时还能看到它在原文里的用法。</p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">官方网站</a> · <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg">前往 Chrome 商店</a> · <a href="https://lingotap.kakacn.com/zh-cn/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme#demo">交互演示</a> · <a href="https://lingotap.kakacn.com/zh-cn/guides/how-to-use-lingotap/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">使用文档</a> · <a href="https://lingotap.kakacn.com/zh-cn/guides/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">学习指南</a> · <a href="https://lingotap.kakacn.com/zh-cn/privacy/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">隐私政策</a> · <a href="https://github.com/kaka-milan-22/LingoTap/issues">报告问题</a></p>

<p align="center"><sub>桌面 Chrome · Manifest V3 · 8 种目标语言 · <a href="LICENSE">MIT 许可证</a></sub></p>

<p align="center"><strong>简体中文</strong> · <a href="README.md">English</a></p>

## 界面速览

<p align="center">
  <img src="docs/store/screenshots/zh/01-local.png" width="720" alt="Chrome Local AI 划词翻译、原文朗读与关键词收藏">
</p>

LingoTap 基于 WXT 和 TypeScript，提供包括泰语在内的 8 种界面语言和 8 种翻译目标语言。首次使用时界面跟随浏览器，未支持的语言回退到英文。翻译目标默认跟随界面，英文界面默认译为简体中文。界面、翻译目标和深色主题可单独设置。

## 安装

### 安装 Chrome 扩展

从 [Chrome Web Store](https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg) 安装 LingoTap，在扩展菜单中固定它。**设置**和**生词本**顶栏的 LingoTap 旁显示当前安装的版本号。

本文介绍 v1.1.2。请在设置中核对版本。旧版可能需要 API Key。Chrome Local AI 需要桌面 Chrome 138 或更高版本以及受支持的设备和语言组合。首次下载需要联网，模型就绪后可在支持的页面离线翻译。

### 从源码构建

本项目使用 npm lockfile，已在 Node.js 20.19.5 上构建。

```sh
npm ci
npm run check
npm run zip
```

本地加载目录为 `.output/chrome-mv3`，分发包为 `.output/lingotap-1.1.2-chrome.zip`。更新已有安装时，在扩展管理页点 **Reload**，再刷新目标网页。

扩展将凭据访问限制在 trusted extension contexts，并校验扩展消息的 sender 和 payload。详见 [CHANGELOG](CHANGELOG.md)。

## 首次翻译

在支持的桌面版 Chrome 上，新安装默认使用 Chrome Local AI。打开 HTTPS 网页，选中句子并点击翻译。首次使用时 Chrome 可能需要下载语言模型，按提示再次点击即可。 本地模式提供关键词、短语和基础译义。需要语境分析时可选择 BYOK。

### Cloud AI (BYOK)

本地翻译免费。Cloud AI（BYOK）使用你自己的 API Key，服务商可能按用量收费。

1. 在设置中选择 **Cloud AI**，选择 **Provider** 并填写对应的 API Key。使用 **Custom (OpenAI-compatible)** 时还需填写 API Base URL；本地服务允许匿名访问时可留空 API Key。
2. 点击 **Load Models**，按 Chrome 提示允许访问 API host，检查自动选中的文本模型。列表按时间倒序排列，缺少日期的模型排在后面，参考版本号排序。也可以手动输入 Model ID。云端模式必须指定模型才能测试、保存和翻译。
3. 点击 **Test Translation** 测试，看到译文后点 **Save**。刷新已打开的网页，选中一句话并点击 **Translate**。

## 支持的 LLM 模型

| Settings 中的 Provider | 可用于翻译的模型 | 调用接口 |
| --- | --- | --- |
| OpenAI | 当前 Key 可用的 GPT 文本模型。初始 Model ID 为 `gpt-4o-mini`。 | Chat Completions；服务提示接口不兼容时尝试 Responses API |
| Claude (Anthropic) | 当前 Key 可用的 Claude Haiku、Sonnet 和 Opus 模型 | Messages API |
| [Google Gemini](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | `https://generativelanguage.googleapis.com/v1beta` · generateContent / streamGenerateContent |
| [Grok (xAI)](https://console.x.ai/team/default/api-keys) | `grok-4.7` | `https://api.x.ai/v1` |
| [OpenRouter](https://openrouter.ai/settings/keys) | `openai/gpt-4o-mini` | `https://openrouter.ai/api/v1` |
| [DeepSeek](https://platform.deepseek.com/api_keys) | `deepseek-flash` | `https://api.deepseek.com` |
| [Qwen (Alibaba Cloud)](https://www.alibabacloud.com/help/en/model-studio/get-api-key) | `qwen3.8-flash` | `https://{workspace}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1` |
| [Kimi (Moonshot AI)](https://platform.kimi.ai/docs/get-your-api-key) | `kimi-k3.1-pro` | `https://api.moonshot.ai/v1` |
| [MiniMax](https://platform.minimax.io/user-center/basic-information/interface-key) | `MiniMax-M3.1-Flash` | `https://api.minimax.io/v1` |
| [Hunyuan (TokenHub)](https://cloud.tencent.com/document/product/1823/130090) | `hy4` | `https://tokenhub.tencentmaas.com/v1` |
| Custom (OpenAI-compatible) | 兼容网关或本地服务提供的文本模型 | 在指定的 API Base URL 调用 Chat Completions，例如 `http://localhost:11434/v1` |

**Load Models** 使用当前 Key 获取服务商的模型目录。翻译时请选择能生成文本并按提示返回 JSON 的模型。目录中也可能包含 embedding 或音频模型。如果网关未提供 `GET /models`，可手动填写 Model ID。远端自定义服务使用 HTTPS，HTTP 仅支持 loopback 地址（`localhost`、`127.0.0.1` 和 `[::1]`）。

Qwen 的 Workspace URL 和 Key 必须来自同一区域（新加坡或北京）。MiniMax 需手动输入 Model ID。OpenRouter 可能将请求转给其他服务商，测试前请核对权限与费用。

在 Google AI Studio 创建自己的 Key，选择 Google Gemini，填入 Key 并测试文本模型。请核对使用资格（年满 18 岁，用于专业或商业用途）及地区付费要求。未付费服务的输入和输出可能用于人工审核和产品改进，请勿发送敏感信息。 [Google](https://ai.google.dev/gemini-api/terms)

## 使用

在 HTTP 或 HTTPS 网页上划词，点 **Translate** 使用默认语言。点 **▾** 后可为本次请求选择简体中文、英语、日语、韩语、西班牙语、意大利语、泰语或法语。右键菜单 **Translate selection** 使用默认语言。滚动时浮层固定在当前窗口位置，点击浮层外部即可收起。

在**设置**中点击**默认目标语言**旁的排序图标，拖动语言行或聚焦后按 ↑ 或 ↓ 调整顺序。顺序会自动保存并同步到 **▾** 菜单，默认目标语言保持不变。拖动翻译浮窗顶部的短横条可以移动浮窗，双击短横条可恢复原位。

点击翻译浮窗里的小喇叭即可朗读原文。音色可在下方「朗读」一节所述的设置中切换。

BYOK 模式下，展开词汇可查看其他释义和带译文的例句。点 **＋** 保存词汇详情、所选原文和对应译文，**✓** 表示已保存。同一词的不同例句在**生词本**中归到同一个词条下。选择**删除生词**将一并删除该词的全部例句，包括搜索时未显示的例句。将词语标为已掌握后，同一源语言的本地推荐会隐藏该词。点击“重新学习”即可恢复。

## 朗读

默认使用 **系统语音**。LingoTap 按原文语言选择匹配的本地 voice。如果没有匹配的 voice，扩展会提示安装。此模式无需朗读用的 API Key。

在 BYOK 模式下，要使用 AI 生成的语音，在 **设置 → 朗读 → 声音** 选择 **OpenAI · AI 生成语音（Marin）**，点击 **保存**。翻译服务商为 OpenAI 时，朗读会复用已配置的 API Key。使用其他翻译服务商时，请在 **朗读用 OpenAI API Key** 中填写 OpenAI Key。如果 Chrome 弹出权限提示，允许访问 OpenAI API。

此模式下，点击喇叭会将要朗读的段落、词汇或例句发送给 OpenAI。单次最多支持 4,096 个字符，费用计入你的 OpenAI API 账户。要切回系统朗读，选择 **系统语音** 并保存。

## 生词本备份

**Export JSON** 导出 version 1 生词本备份，包括原文、译文、语境释义和已保存的发音信息或额外例句。**Import JSON** 按词汇和原文合并，导入内容可以补齐已有条目缺失的词汇详情。卸载扩展前可以先导出备份。

API Key 和设置保存在当前 Chrome profile 的扩展本地存储中。在 BYOK 模式下，Background Service Worker 将翻译请求发给你配置的服务商。生词本备份不包含凭据或设置。

## 验收记录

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
