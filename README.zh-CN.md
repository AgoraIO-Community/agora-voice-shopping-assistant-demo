# Agora 语音购物助手演示

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

本文仅翻译文档；应用界面和语音对话仍使用英语。请使用下方英文示例试说，中文仅供理解。

模拟办公耳机供应商的销售外呼。销售代表 Jamie 使用 Agora Conversational AI 与你对话，解答产品问题并比较 Shopify 实时商品。

**[在线体验 →](https://agora-voice-shopping-assistant-demo.vercel.app/?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_live_demo_v1)**

**[在 Agora Recipes 探索更多语音 AI 演示 →](https://recipes.agora.io/topics/popular-use-cases?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_topics_v1#recipes)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![Shopify](https://img.shields.io/badge/Shopify-Global_Catalog-7AB55C)](https://shopify.dev/docs/agents/catalog/global-catalog)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[功能](#features) · [技术栈](#tech-stack) · [本地运行](#run-locally) · [部署到 Vercel](#deploy-to-vercel) · [使用流程](#how-it-works) · [定制](#customize) · [常见问题](#faq) · [更多](#more)

<a id="what-you-can-do"></a>

<a id="features"></a>

## 功能

- **模拟销售来电。** Jamie 主动开场并了解团队采购需求。
- **结合上下文查询 Shopify。** 可以追问已讨论的选项，也可以要求查找更多选项或调整搜索条件。
- **市场选择：** 默认配送到美国。你可以用语音更改配送国家或指定币种。
- **预算比较：** 在可选预算内比较商品。
- **商品详情：** 询问价格、可售情况、规格选项和商家。
- **追问与转写：** 调整需求并查看实时文字记录。
- **意见反馈：** 通话结束后告诉我们体验如何、你想做什么。如果这不是你的场景，点击开始按钮下方的 **Don't see your use case?**。自托管时，在 `lib/submit-feedback.ts` 中配置提交方式即可收集反馈。
- **工具调用可见：** 每次工具调用都会出现在文字记录中，包括参数、结果和耗时。Shopify 商品目录和 Northline CRM 的工具调用都会显示。

<a id="tech-stack"></a>

## 技术栈

- **前端：**  Next.js、React、TypeScript。
- **语音 AI：**  Agora Conversational AI、Agents SDK、RTC、RTM。
- **模型：**  Deepgram STT、OpenAI LLM、MiniMax TTS。
- **商品数据：** 通过只读工具访问 Shopify Global Catalog。

<a id="quick-start"></a>

<a id="run-it"></a>

<a id="try-it"></a>

<a id="conversation"></a>

## 快速开始

<a id="run-locally"></a>

### 使用 npm 创建项目

使用 Node.js 24 创建完整、可编辑的项目：

```bash
npx agora-voice-shopping-assistant-demo@latest my-app
cd my-app
```

然后按照下方步骤安装依赖并配置凭据。目标目录必须不存在或为空；生成器不会安装依赖或配置凭据。`@latest` 使用 npm 最新已发布版本，可能与仓库不同。维护者请参阅 [npm 发布与 Vercel 自动化说明（英文）](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md)。

### 本地运行

需要 Node.js 24、pnpm 9.15.9，以及已启用 Conversational AI 的 [Agora 项目](https://console.agora.io/)。

**1. 安装与配置**

克隆或下载本仓库，然后在仓库目录中打开终端。

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

在 [Agora Console](https://console.agora.io/) 创建或选择项目。打开 **Manage credentials**，将 **App ID** 和 **Primary certificate** 复制到 `.env.local`（[操作说明](https://docs.agora.io/en/introduction/console-setup)）：

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
```

默认语音和语言模型无需单独配置 API Key。App Certificate 仅限服务端使用，请保存在 `.env.local`，不要暴露在浏览器代码中。配置模板见 [env.local.example](env.local.example)。

在字幕区显示商品卡和两款对比表时，Agora 需要能访问应用的 HTTPS 地址。Vercel 生产环境可使用系统提供的生产 URL，其他部署通过 `SHOPPING_TOOL_ORIGIN` 指定该地址。服务端用现有的 App ID 和 App Certificate 签发短期 Signaling Token。基本配置即可使用语音购物。

Shopify 可选配置见 [env.local.example](env.local.example)。

**2. 启动应用**

```bash
pnpm run doctor
pnpm run dev
```

打开 [http://localhost:3000](http://localhost:3000)，选择 **Start simulated call** 并允许使用麦克风。需要时可请助手总结对话，点击挂断按钮（**End session**）结束。

每次会话满 10 分钟自动结束，点击 Start again 可重新开始。

<a id="deployment"></a>

<a id="deploy-to-vercel"></a>

### 部署到 Vercel

[![部署到 Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-voice-shopping-assistant-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console.%20Enable%20Conversational%20AI%20for%20the%20project.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-voice-shopping-assistant-demo&repository-name=agora-voice-shopping-assistant-demo)

1. 点击按钮，将本仓库克隆到你的 Git 账户并导入 Vercel。
2. 选择 **Next.js** 和 Node.js 24。
3. 在 **Environment Variables** 中填写 `NEXT_PUBLIC_AGORA_APP_ID` 和 `NEXT_AGORA_APP_CERTIFICATE`，然后部署。

Community 官方演示站通过 GitHub Actions 在验证通过后部署生产环境。仅修改 README 或文档不会部署；`main` 上的应用、静态资源、依赖和构建配置变更会触发部署。凭据、路径过滤和手动部署详见[维护者部署说明（英文）](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions)。生产部署 workflow 仅在 Community 仓库运行。

<a id="how-it-works"></a>

## 使用流程

1. **开始模拟来电。** 允许使用麦克风，等待助手主动开场。
2. **描述采购需求。** 告诉办公耳机供应商你的用途、预算、数量或采购时间。
3. **提问和比较。** Jamie 优先用本次通话已有的信息回答，按需补查具体型号。关键信息不清楚时，先问一句。
4. **决定是否让销售跟进。** 如果你有明确采购意向，助手会在 CRM 中准备一条销售跟进，并请你确认。你可以用语音回答，也可以点击文字记录中的 **Approve** 或 **Decline**。确认后，助手用模拟交接话术收尾。点击 **End session** 断开通话。

### 架构

```mermaid
flowchart TB
  Browser[浏览器语音工作区] <-->|RTC 音频| Agent[Agora 语音 AI Agent]
  Agent -->|RTM 转写和事件| Browser
  Browser -->|启动和停止请求| Server[Next.js 服务端]
  Server -->|RTC 和 RTM token| Browser
  Server -->|启动和停止| Agent
  Agent -->|只读 HTTP 工具| Catalog[Shopify Global Catalog MCP]
  Catalog -->|搜索结果和商品详情| Agent
```

Next.js 签发浏览器 token 并启动 Agora Agent。Agent 在对话中查询 Shopify 商品信息。详见 [ARCHITECTURE.md](ARCHITECTURE.md)。

<a id="faq-and-limitations"></a>

<a id="faq"></a>

## 常见问题

### 需要 Shopify 商店或 API Key 吗？

体验演示不需要。生产使用请参阅 [Shopify 认证指南](https://shopify.dev/docs/agents/get-started/authentication)。

### 可以问助手什么？

可以说：“We need 20 wired headsets for our support team next month. What can we get for under $100 each?”（我们下个月需要为客服团队采购 20 副有线耳机，每副预算 100 美元，有哪些选择？）

### 商品推荐来自哪里？

Shopify Global Catalog 提供当前商家商品信息。请在商家网站核对商品详情和最终价格，并在商家网站完成购买。

### 为什么找不到符合要求的商品？

结果取决于搜索词、配送国家、币种和预算。可换关键词或调整预算；服务提示限流时请稍后重试。

### 为什么无法启动语音会话？

检查浏览器麦克风权限、输入设备、Agora App ID、App Certificate 和 Conversational AI 权限。请使用 localhost 或 HTTPS。运行 `pnpm run doctor` 检查本地配置，再按页面错误提示重试。

### 可以保存对话副本吗？

可以。在 Inspector 中选择 **Export session evidence**，将当前或最近一次通话下载为 JSON。请在开始新通话或刷新页面前导出。

<a id="customize"></a>

### 如何让演示更贴近真实业务？

通过 [RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm)、[工具调用](https://docs.agora.io/en/ai/build/tools/custom-tools)或 [MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools) 连接自己的知识库和业务服务。

### 如何适配自己的场景？

按你的场景定制 Agent 提示词、业务工具和界面。

## 许可与来源

采用 [MIT License](LICENSE)。请保留[第三方声明](THIRD_PARTY_NOTICES.md)。 商品数据：[Shopify Global Catalog](https://shopify.dev/docs/agents/catalog/global-catalog)。

<a id="more"></a>

## 更多

- **[Recipes](https://recipes.agora.io/)：** 探索更多 Agora 演示与集成。
- **[Docs](https://docs.agora.io/en/ai)：** 学习构建和扩展语音 Agent。
- **[Console](https://console.agora.io/)：** 创建项目，管理凭据和用量。

本地 CRM 审批使用 Node 24 的 SQLite，可通过 `SHOPPING_DECISIONS_DB_PATH` 指定数据库文件。Vercel 部署须配置支持 EVAL 的 Redis HTTPS REST 地址 `SHOPPING_DECISIONS_REDIS_URL` 和令牌 `SHOPPING_DECISIONS_REDIS_TOKEN` 才能提交审批。仅保存有时效的会话摘要键和决定。商品比较支持下载市场和商品变体 ID。
