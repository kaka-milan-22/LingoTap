# LingoTap

[English](README.md) · **简体中文**

**划词，轻点，即可翻译。**

桌面 Chrome 划词翻译扩展，使用 WXT、TypeScript 和 Manifest V3。默认 English UI、简体中文译文和 Dark 主题。

## Mac 本地安装

1. 打开 `chrome://extensions`，开启 **Developer mode**，点 **Load unpacked**。
2. 从源码安装时，先按下方「从源码构建」运行构建命令，再选择项目目录下的 `.output/chrome-mv3`。在 macOS 目录选择器中可按 **⌘⇧G** 输入完整路径。如果使用 ZIP，先解压，再选择包含 `manifest.json` 的目录。
3. 在 Chrome 工具栏的扩展菜单中固定 **LingoTap**。点击图标打开 **Vocabulary**，再点 **Settings**。
4. 选择 **OpenAI**、**Claude (Anthropic)** 或 **Gemini (Google)**，填写对应服务商的 API Key。Load Models 会列出服务返回的模型，Claude 和 Gemini 自动翻页。请选可生成文本的模型用于翻译；embedding、语音等专用模型也可能出现在目录里。使用自定义服务时选 **Custom (OpenAI-compatible)**，填写服务的 Model ID 和 API Base URL，例如 `http://localhost:11434/v1`。扩展会自动追加 `/chat/completions`。远端服务使用 HTTPS，本机支持 HTTP。无需鉴权时将 API Key 留空。
5. 点 **Load Models** 获取当前 Provider 的模型列表。在 **Model** 输入关键词筛选，点击模型或用方向键和 Enter 选中。也可直接填写 Model ID，适用于未提供 `GET /models` 的服务。
6. 点 **Test Translation**，在 Chrome 提示时允许访问所选 API host。确认固定短句的译文后点 **Save**。刷新安装前已打开的网页。

## 使用

在 HTTP 或 HTTPS 网页上划词，点 **Translate** 使用默认语言。点 **▾** 后可为本次请求选择简体中文、繁體中文（台灣）、英语、日语、韩语、西班牙语、意大利语或法语。右键菜单 **Translate selection** 使用默认语言。点击外部或按 Esc 收起。

点击翻译浮窗里的小喇叭即可朗读原文。音色可在下方「朗读」一节所述的设置中切换。

点词汇旁的 **＋** 收藏，**✓** 表示当前词和例句已保存。同一词的不同例句显示在同一个词条下。

**Export JSON** 导出 version 1 备份，内容包括词汇、语境释义、所选原文和对应译文。**Import JSON** 合并导入，按词汇和原文去重并保留已有记录。卸载扩展前可以先导出备份。API Key 和设置保存在当前 Chrome profile 的扩展本地存储中。Content Script 仅获取显示偏好和翻译结果，Background Service Worker 负责调用模型。

## 朗读

默认使用 **系统语音**。LingoTap 根据检测到的原文语言和地区选择浏览器提供的 voice，无需朗读用的 API Key。

要使用 AI 生成的语音，在 **设置 → 朗读 → 声音** 选择 **OpenAI · 自然语音（Marin）**，点击 **保存**。翻译服务商为 OpenAI 时，朗读会复用已配置的 API Key。使用其他翻译服务商时，请在 **朗读用 OpenAI API Key** 中填写 OpenAI Key。如果 Chrome 弹出权限提示，允许访问 OpenAI API。

此模式下，每次点击喇叭开始朗读，扩展会将选中的原文发送给 OpenAI。单次最多支持 4,096 个字符，费用计入你的 OpenAI API 账户。要切回系统朗读，选择 **系统语音** 并保存。

## 从源码构建

本项目使用 npm lockfile，已在 Node.js 20.19.5 上构建。

```sh
npm ci
npm run check
npm run zip
```

本地加载目录为 `.output/chrome-mv3`，分发包为 `.output/lingotap-1.0.0-chrome.zip`。更新已有安装时，在扩展管理页点 **Reload**，再刷新目标网页。

## 验收记录

使用独立 Chrome for Testing profile 和本地 OpenAI-compatible 测试服务。自动化测试副本预授了 localhost 权限，交付包在 Settings 按需申请。MDN Selection 文档上验证了默认中文翻译、单次日语翻译、English/Dark 切换为简体中文/Light、朗读按钮触发、同词不同例句收藏、已收藏状态和 JSON 恢复。清空测试生词后导入恢复两条，再次导入新增零条。

X 首页和公开帖子在测试网络返回 HTTP 403。X 实站、Chrome 原生右键菜单和首次权限确认、真实模型译文质量及扬声器实际出声仍待人工验收。

OpenAI 朗读已使用模拟 API 响应验证请求路由、API Key 选择及音频数据传输。实际音质仍需使用真实服务试听。
