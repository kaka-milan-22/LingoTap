<p align="center">
  <img src="public/icon/128.png" width="96" height="96" alt="">
</p>

<h1 align="center">LingoTap 点译 · 在日常浏览中学英语</h1>

<p align="center">在网页上选中一句话，查看译文，听原文发音。<br>把生词和例句一起收藏，下次复习时还能看到它在原文里的用法。</p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme"><img alt="Website" src="https://img.shields.io/badge/website-LingoTap-166534?style=flat-square"></a> <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg"><img alt="Chrome Web Store" src="https://img.shields.io/badge/Chrome_Web_Store-install-356347?style=flat-square"></a> <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-59645d?style=flat-square"></a> <a href="https://github.com/kaka-milan-22/LingoTap/releases/tag/v1.0.7"><img alt="Source release: v1.0.7" src="https://img.shields.io/badge/release-v1.0.7-59645d?style=flat-square"></a></p>

<p align="center"><a href="https://lingotap.kakacn.com/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">官方网站</a> · <a href="https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg">前往 Chrome 商店</a> · <a href="https://lingotap.kakacn.com/zh-cn/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme#demo">交互演示</a> · <a href="https://lingotap.kakacn.com/zh-cn/guides/how-to-use-lingotap/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">使用文档</a> · <a href="https://lingotap.kakacn.com/zh-cn/guides/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">学习指南</a> · <a href="https://lingotap.kakacn.com/zh-cn/privacy/?utm_source=github&amp;utm_medium=referral&amp;utm_campaign=lingotap_readme">隐私政策</a> · <a href="https://github.com/kaka-milan-22/LingoTap/issues">报告问题</a></p>

<p align="center"><sub>桌面 Chrome · Manifest V3 · 8 种目标语言 · <a href="LICENSE">MIT 许可证</a></sub></p>

<p align="center"><strong>简体中文</strong> · <a href="README.md">English</a></p>

## 界面速览

<p align="center">
  <img src="docs/store/screenshots/zh_CN/01-translate.png" width="640" alt="选中英文技术文档中有关网络缓冲区的句子，在原网页查看中文译文和 buffer 的语境释义">
</p>

LingoTap 基于 WXT 和 TypeScript，提供 8 种界面和翻译语言。首次使用时界面跟随浏览器，未支持的语言回退到英文。翻译目标默认跟随界面，英文界面默认译为简体中文。界面、翻译目标和深色主题可单独设置。

## 安装

### 安装 Chrome 扩展

从 [Chrome Web Store](https://chromewebstore.google.com/detail/lingotap/cfdncgeodbegdpcedkcgnofdkpnkmjdg) 安装 LingoTap，在扩展菜单中固定它，再从工具栏打开**设置**。

如需从源码试用八语版本，请使用 `code` 分支。GitHub 上的 `v1.0.7` tag 对应较早的构建。

### 从源码构建

本项目使用 npm lockfile，已在 Node.js 20.19.5 上构建。

```sh
npm ci
npm run check
npm run zip
```

本地加载目录为 `.output/chrome-mv3`，分发包为 `.output/lingotap-1.0.7-chrome.zip`。更新已有安装时，在扩展管理页点 **Reload**，再刷新目标网页。

源码版本 **v1.0.7** 将凭据访问限制在 trusted extension contexts，并校验扩展消息的 sender 和 payload。详见 [CHANGELOG](CHANGELOG.md)。

## 首次翻译

1. 选择 **Provider** 并填写对应的 API Key。使用 **Custom (OpenAI-compatible)** 时还需填写 API Base URL；本地服务允许匿名访问时可留空 API Key。
2. 点击 **Load Models**，按 Chrome 提示允许访问 API host，搜索并选择文本生成模型。也可以直接输入 Model ID。
3. 点击 **Test Translation** 测试，看到译文后点 **Save**。刷新已打开的网页，选中一句话并点击 **Translate**。

## 支持的 LLM 模型

| Settings 中的 Provider | 可用于翻译的模型 | 调用接口 |
| --- | --- | --- |
| OpenAI | 当前 Key 可用的 GPT 文本模型。初始 Model ID 为 `gpt-4o-mini`。 | Chat Completions；服务提示接口不兼容时尝试 Responses API |
| Claude (Anthropic) | 当前 Key 可用的 Claude Haiku、Sonnet 和 Opus 模型 | Messages API |
| Custom (OpenAI-compatible) | 兼容网关或本地服务提供的文本模型 | 在指定的 API Base URL 调用 Chat Completions，例如 `http://localhost:11434/v1` |

**Load Models** 使用当前 Key 获取服务商的模型目录。翻译时请选择能生成文本并按提示返回 JSON 的模型。目录中也可能包含 embedding 或音频模型。如果网关未提供 `GET /models`，可手动填写 Model ID。远端自定义服务使用 HTTPS，localhost 支持 HTTP。

## 使用

在 HTTP 或 HTTPS 网页上划词，点 **Translate** 使用默认语言。点 **▾** 后可为本次请求选择简体中文、繁體中文（台灣）、英语、日语、韩语、西班牙语、意大利语或法语。右键菜单 **Translate selection** 使用默认语言。滚动时浮层固定在当前窗口位置，点击浮层外部即可收起。

点击翻译浮窗里的小喇叭即可朗读原文。音色可在下方「朗读」一节所述的设置中切换。

点词汇旁的 **＋** 收藏，**✓** 表示当前词和例句已保存。同一词的不同例句显示在同一个词条下。

**Export JSON** 导出 version 1 备份，内容包括词汇、语境释义、所选原文和对应译文。**Import JSON** 合并导入，按词汇和原文去重；若已有词条缺少详细释义和例句，可从备份补齐。卸载扩展前可以先导出备份。API Key 和设置保存在当前 Chrome profile 的扩展本地存储中。请求翻译时，Background Service Worker 会将选中文字和所需的 API 凭据发送至配置的服务。生词本备份不含设置和 API Key。

## 朗读

默认使用 **系统语音**。LingoTap 使用与原文语言匹配的本地语音，无需朗读用的 API Key。如果没有匹配的语音，扩展会提示安装。

要使用 AI 生成的语音，在 **设置 → 朗读 → 声音** 选择 **OpenAI · AI 生成语音（Marin）**，点击 **保存**。翻译服务商为 OpenAI 时，朗读会复用已配置的 API Key。使用其他翻译服务商时，请在 **朗读用 OpenAI API Key** 中填写 OpenAI Key。如果 Chrome 弹出权限提示，允许访问 OpenAI API。

此模式下，点击喇叭会将要朗读的单词、段落或例句发送给 OpenAI，使用 `gpt-4o-mini-tts` 模型和 `marin` 语音。单次最多支持 4,096 个字符，费用计入你的 OpenAI API 账户。要切回系统朗读，选择 **系统语音** 并保存。

## 验收记录

使用独立 Chrome for Testing profile 和本地 OpenAI-compatible 测试服务。自动化测试副本预授了 localhost 权限，交付包在 Settings 按需申请。MDN Selection 文档上验证了默认中文翻译、单次日语翻译、English/Dark 切换为简体中文/Light、朗读按钮触发、同词不同例句收藏、已收藏状态和 JSON 恢复。清空测试生词后导入恢复两条，再次导入新增零条。

X 首页和公开帖子在测试网络返回 HTTP 403。X 实站、Chrome 原生右键菜单和首次权限确认、真实模型译文质量及扬声器实际出声仍待人工验收。

OpenAI 朗读已使用模拟 API 响应验证请求路由、API Key 选择及音频数据传输。实际音质仍需使用真实服务试听。
