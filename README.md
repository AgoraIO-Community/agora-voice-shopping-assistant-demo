# Agora Voice Shopping Assistant Demo

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

Role-play an outbound sales call from an office headset supplier. Jamie, the sales representative, answers questions and compares live Shopify offers using Agora Conversational AI.

**[Try the live demo →](https://agora-voice-shopping-assistant-demo.vercel.app/?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_live_demo_v1)**

**[Explore more voice AI demos on Agora Recipes →](https://recipes.agora.io/topics/popular-use-cases?utm_source=github&utm_medium=referral&utm_campaign=recipes_top10&utm_content=readme_topics_v1#recipes)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![Shopify](https://img.shields.io/badge/Shopify-Global_Catalog-7AB55C)](https://shopify.dev/docs/agents/catalog/global-catalog)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[Features](#features) · [Tech stack](#tech-stack) · [Run locally](#run-locally) · [Deploy to Vercel](#deploy-to-vercel) · [How it works](#how-it-works) · [Customize](#customize) · [FAQ](#faq) · [More](#more)

<!-- Recipes URL: add the published Agora Recipes page URL here. -->
<!-- Video: add a recording of product search and comparison here. -->

<a id="what-you-can-do"></a>

## Features

- **Simulated sales call:** Jamie opens the call and asks about your team’s purchasing needs.
- **Context-aware Shopify search:** discuss the options already on the call and search again when you ask for new options or your requirements change.
- **Delivery market:** starts in the United States. Change the country or request a currency by voice.
- **Budget-aware comparisons:** compare products within an optional budget.
- **Product details:** ask about prices, availability, variants, and sellers.
- **Follow-up conversation and transcript:** change your requirements and follow the live transcript.
- **Feedback:** after a call, tell us how it went and what you want to build. If the demo is not your use case, choose **Don't see your use case?** under the start button. For a self-hosted demo, configure delivery in `lib/submit-feedback.ts` to collect responses.
- **Visible tool calls:** each tool call appears in the transcript with its arguments, result and duration. The live Shopify Catalog and the Northline CRM tools are both shown.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript.
- **Voice:** Agora Conversational AI and Agents SDK, with RTC audio and RTM transcripts.
- **Models:** Deepgram STT, OpenAI LLM, MiniMax TTS.
- **Product data:** Shopify Global Catalog through read-only tools.

<a id="quick-start"></a>
<a id="run-it"></a>
<a id="try-it"></a>

## Getting Started

### Create with npm

Use Node.js 24 to create a complete editable project:

```bash
npx agora-voice-shopping-assistant-demo@latest my-app
cd my-app
```

Then follow the installation and configuration steps below. The destination must be new or empty; the creator does not install dependencies or configure credentials. `@latest` uses the latest published version, which may differ from this repository. Maintainers: see [npm releases and Vercel automation](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md).

### Run Locally

You need Node.js 24, pnpm 9.15.9, and an [Agora project](https://console.agora.io/) with Conversational AI enabled.

**1. Install and configure**

Clone or download this repository, then open a terminal in its directory.

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

Create or select a project in [Agora Console](https://console.agora.io/). Open **Manage credentials** and copy its **App ID** and **Primary certificate** into `.env.local` ([instructions](https://docs.agora.io/en/introduction/console-setup)):

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
```

The default models need no separate provider API keys. Keep the App Certificate server-only. Optional Shopify settings are listed in [env.local.example](env.local.example).

To show offers in the transcript, use a public HTTPS origin reachable by Agora. Vercel production can use its system production URL. For other deployments set `SHOPPING_TOOL_ORIGIN` to that origin. The server uses the existing App ID and App Certificate to issue short-lived Signaling publish tokens. Voice shopping is available with the basic setup.

**2. Start the app**

```bash
pnpm run doctor
pnpm run dev
```

Open [localhost:3000](http://localhost:3000), choose **Start simulated call**, and allow microphone access. Use **End session** to finish.

Each session ends automatically after 10 minutes; choose Start again to continue.

<a id="deployment"></a>

### Deploy to Vercel

[![Import into Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-voice-shopping-assistant-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console.%20Enable%20Conversational%20AI%20for%20the%20project.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-voice-shopping-assistant-demo&repository-name=agora-voice-shopping-assistant-demo)

1. Click the button to clone this repository into your Git account and import it into Vercel.
2. Select **Next.js** and Node.js 24.
3. Add `NEXT_PUBLIC_AGORA_APP_ID` and `NEXT_AGORA_APP_CERTIFICATE` under **Environment Variables**, then deploy.

The maintained Community demo uses GitHub Actions for production deployment after verification. README/documentation-only updates do not deploy; application, asset, dependency and build configuration changes on `main` do. See [maintainer deployment setup](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions) for credentials, path filters and manual deployment. The production workflow runs only in the Community repository.

## How It Works

1. **Start the simulated call.** Allow microphone access and wait for the assistant to introduce itself.
2. **Describe your needs.** Tell the office headset supplier about your team, budget, quantity or purchase timeline.
3. **Ask questions and compare.** Jamie uses the offers already discussed when they answer your question, checks missing model details as needed, and asks a short clarification if an important detail is unclear.
4. **Choose whether to follow up.** When there is a clear buying intent, the assistant prepares a sales follow-up in the CRM and asks you to approve it. Answer by voice or with **Approve** or **Decline** in the transcript. After you approve, the assistant ends the role-play with a simulated handoff. Use **End session** to disconnect.

### Architecture

```mermaid
flowchart TB
  Browser[Browser voice workspace] <-->|Audio over RTC| Agent[Agora voice AI Agent]
  Agent -->|Transcript and events over RTM| Browser
  Browser -->|Start and stop requests| Server[Next.js server]
  Server -->|RTC and RTM tokens| Browser
  Server -->|Start and stop| Agent
  Agent -->|Read-only HTTP tools| Catalog[Shopify Global Catalog MCP]
  Catalog -->|Search results and product details| Agent
```

Next.js issues browser tokens and starts the Agora Agent. The Agent queries Shopify for products during the conversation. See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

<a id="faq-and-limitations"></a>

## FAQ

### Do I need a Shopify store or API key?

No, you can try the demo without them. For production use, see [Shopify’s authentication guide](https://shopify.dev/docs/agents/get-started/authentication).

### What can I ask the assistant?

Try “We need 20 wired headsets for our support team next month. What can we get for under $100 each?”

### Where do the product recommendations come from?

Shopify Global Catalog supplies current merchant listings. Confirm product details and final prices on the merchant website, where you complete the purchase.

### Why can’t I start a voice session?

Check microphone permission, your Agora credentials, and Conversational AI access. Run `pnpm run doctor` and follow the error shown on the page.

### Why can’t the assistant find products for my request?

Offers depend on your search, delivery country, currency, and budget. Try different terms or adjust the budget. If the service reports a rate limit, retry later.

### Can I save a copy of the conversation?

In Inspector, select **Export session evidence** to download JSON. Export before starting another call or refreshing the page.

<a id="customize"></a>

### How do I make this demo more realistic?

Connect your own knowledge base and business services using [RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm), [tool calling](https://docs.agora.io/en/ai/build/tools/custom-tools), or [MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools).

### How do I adapt this demo to my own use case?

Customize the agent’s prompt, business tools, and interface for your scenario.

## License and Attribution

[MIT License](LICENSE). Product data: [Shopify Global Catalog](https://shopify.dev/docs/agents/catalog/global-catalog). See [third-party notices](THIRD_PARTY_NOTICES.md).

## More

- **[Recipes](https://recipes.agora.io/):** Explore more Agora demos and integrations.
- **[Docs](https://docs.agora.io/en/ai):** Learn how to build and extend voice agents.
- **[Console](https://console.agora.io/):** Create projects and manage credentials and usage.

Local CRM decisions use SQLite on Node 24. Set `SHOPPING_DECISIONS_DB_PATH` to select a database file. On Vercel set `SHOPPING_DECISIONS_REDIS_URL` and `SHOPPING_DECISIONS_REDIS_TOKEN` to the HTTPS REST endpoint and token of a Redis service supporting EVAL. Final decisions require shared storage on Vercel. Only a scoped digest and the decision are retained for the ticket lifetime. The catalog comparison can export its market and variant IDs.
