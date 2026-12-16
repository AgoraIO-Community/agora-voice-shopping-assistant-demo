# Agora Voice Shopping Assistant Demo

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

## Northline development preview

Browse twelve fictional headphones without microphone access. Choose Drift, select Lake and add one pair. Increase the quantity, reload and review the simulated checkout. Expect USD 158 and no payment or order. The cart lasts up to one hour in a single server process and resets on restart.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For voice, copy `env.local.example` to `.env.local` only if absent. Configure `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Set `SHOPPING_TOOL_ORIGIN` to a public HTTPS origin that reaches the same running process. Restart and choose **Talk to Jamie**. Without a reachable tool endpoint the assistant cannot manage the cart. The storefront does not require Shopify credentials.

Try “Compare this one with Relay for calls” and “Add one more of this color.” Click to decrease quantity and ask Jamie to check the total. Use `pnpm verify:store` for offline contract checks. Live voice and RTM require separate validation. Use one Node process for deployment. Multiple replicas and serverless instances cannot reliably share a cart. A Shopify development-store adapter is pending.

[Recipe](RECIPE.md) · [Architecture](ARCHITECTURE.md) · [Third-party notices](THIRD_PARTY_NOTICES.md) · [License](LICENSE)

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

### Why can’t I start a voice session?

Check microphone permission, your Agora credentials, and Conversational AI access. Run `pnpm run doctor` and follow the error shown on the page.

### Can I save a copy of the conversation?

In Inspector, select **Export session evidence** to download JSON. Export before starting another call or refreshing the page.

## More

- **[Recipes](https://recipes.agora.io/):** Explore more Agora demos and integrations.
- **[Docs](https://docs.agora.io/en/ai):** Learn how to build and extend voice agents.
- **[Console](https://console.agora.io/):** Create projects and manage credentials and usage.
