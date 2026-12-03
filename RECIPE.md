# Agora Voice Shopping Assistant Demo

## 1. Overview

Simulate an outbound call from a multi-brand office headset supplier. Jamie opens the call as a sales representative for the fictional Northline Headsets. Jamie answers questions, learns the team’s purchasing needs, and closes with a simulated sales handoff when the caller shows clear purchasing intent and agrees to follow-up. This version supports live, read-only Shopify product discovery. Compare returned products against a budget in the buyer-confirmed currency and send buyers to merchant websites. No cart changes, order placement, payment collection, stock reservation, saved shopping history or cross-session business records are available. Keep credentials server-only and never claim a purchase, payment or shipment was completed.

## 2. Try the Demo

Follow [local setup](README.md#run-it). Choose Start simulated call and wait for the assistant to open the call. Tell it you need 20 wired headsets for a support team next month with a budget of USD 100 each. Ask for a two-product comparison or refine a requirement at any point. When inline offers are configured, use the product card or comparison table in the transcript to open the merchant website. FAQ in the upper-right header opens the usage drawer beside Inspector and Build.

## 3. Architecture & Tech Stack

The browser uses Agora RTC for audio and RTM for transcript and Agent events. The managed Agent uses read-only HTTP tools for Shopify Global Catalog search and product details. With inline offers enabled, those tools use the application’s public HTTPS route to verify and display offers, and two CRM tools for the fictional Northline team look up the prospect and prepare a sales follow-up. Every tool call is published as AG-UI tool call events and shown in the transcript with the adopted Agent UI Agent Run. Replace `lib/crm.ts` with your CRM client to connect a real CRM. Next.js signs Agora credentials and starts/stops the Agent. No public callback tunnel, database, result store or application-managed cart is needed.

The existing Next.js 16, React 19, TypeScript, agora-agents, Agora RTC/RTM and adopted agent-ui components remain in use.

## 4. Prerequisites & Configuration

Use Node.js 24 and pnpm 9.15.9. Preserve .env.local and configure NEXT_PUBLIC_AGORA_APP_ID and server-only NEXT_AGORA_APP_CERTIFICATE. Anonymous Shopify local trials need no key; optional SHOPIFY_CATALOG_ACCESS_TOKEN and SHOPIFY_UCP_AGENT_PROFILE_URL are documented in env.local.example. Production needs an owned UCP profile and appropriate Catalog credentials. For inline cards and comparisons, set `SHOPPING_TOOL_ORIGIN` to the deployment’s public HTTPS origin when required, as documented in the [README](README.md). The server signs the Signaling publish token with the existing App Certificate.

## 5. Quick Start

~~~bash
pnpm install --frozen-lockfile
pnpm run doctor
pnpm run dev
~~~

Open http://localhost:3000. Open FAQ from the header or choose Start simulated call. The page requests microphone access only after the voice start action.

## 6. How It Works

The Agent connects to Shopify's official Global Catalog MCP with a read-only allowlist. Jamie interprets each turn in context. If a key detail is unclear, Jamie asks one short question and waits for an answer. Jamie reuses the catalog facts already available in the call, checks specific models when more detail or verification is needed, and searches for new offers when the caller asks for them or changes a requirement that affects the available matches. Built-in static filler words acknowledge response waits after 1500 ms, including tool waits, without an additional LLM request. The page shows the shared voice workspace; FAQ opens on demand in a right-side drawer. Legacy simulated cart/order APIs remain disabled.

Each session ends automatically after 10 minutes; choose Start again to continue.

## 7. Customize for Your Business

Edit lib/agent-config.ts for conversation flow, lib/agent-tools.ts for the HTTP-to-MCP allowlist, lib/shopify-config.ts for the profile/token and components/ScenarioFaq.tsx for usage answers. Keep product data fresh, delivery country and any explicit currency consistent across tools, currency minor units correct, and purchase completion on merchant websites. A budget is optional. Default to US delivery and report each returned currency. Compare prices within the same currency; do not invent conversion rates or guarantee market coverage.

## 8. Deployment & Validation

Follow [deployment instructions](README.md#deployment). Run pnpm run verify; run pnpm run verify:docker separately. Mocked Agora checks and synthetic Shopify HTTP tests do not prove actual speech or hosting. Validate real Catalog requests, desktop/mobile UI, real tool-backed conversations, interruption and clean stop separately.
