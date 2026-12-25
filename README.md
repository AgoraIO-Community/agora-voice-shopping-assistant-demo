# Agora Voice Shopping Assistant Demo

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

[Try the live storefront](https://agora-voice-shopping-assistant-demo.vercel.app/)

## Northline development preview

Browse nine fictional home, travel and audio products without microphone access. Choose Drift, select Lake and add one pair. Increase the quantity, reload and review the simulated checkout. Expect USD 158 and no payment or order. Carts expire one hour after creation. A local server without Redis also loses its carts on restart.

Choose **Talk to Jamie** to start voice shopping. The transcript opens next to the products on desktop and below them on a phone. The controls stay available while you browse. To compare products manually, choose **Compare** on two items. Select a color to see that finish before adding it to the cart.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For voice, copy `env.local.example` to `.env.local` only if absent. Configure `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Set `SHOPPING_TOOL_ORIGIN` to a public HTTPS origin that reaches the same deployment. Restart and choose **Talk to Jamie**. Without a reachable tool endpoint the assistant cannot manage the cart. The storefront does not require Shopify credentials.

The first local install records its start time in `.agora-demo-install-time`. pnpm writes it before dependency resolution. With `npm install`, the install script reads the npm process start time when available. Reinstalling preserves the original value.

### Try a voice-only shopping trip

After **Talk to Jamie**, try these requests in order without clicking a product.

1. “Compare two headphones for calls under $100 each.” Expect Drift and Relay side by side. “Suggest two travel gifts under $100 each” asks for a shortlist instead.
2. “Show Drift in Cream.” Then “Switch to Lake.” Check the photo and selected color. If the color is unclear, name a listed option before asking for a quantity.
3. “Put two of this color in my cart.” Ask “What's in my cart?” Expect two Lake pairs for USD 158.
4. “Preview the demo checkout.” The cart shows the simulated summary automatically. “Make that one pair” changes the subtotal to USD 79 and dismisses the previous review. No order, payment or personal details are involved.

A manual selection also works with voice. Jamie interprets the conversation. The store checks the catalog, search scope, budget, stock, selected option and revision. If Jamie asks for clarification, name the product, option and quantity. On an open product without a selection, the browser can send a uniquely mentioned option ID to the same app without sending the transcript. A matching signed add request can then select and add together.

If a voice cart update fails, look above the products for a message. Check the cart before retrying. For a missing option, select it on the product page and tap **Add to cart** once.

Use `pnpm verify:store` for offline signed tool checks. Live speech recognition, model choices and RTM delivery need separate testing.

### Shared carts on Vercel

Set the server-only `REDIS_URL` in Vercel before deploying. Use a Redis 7 connection URL with TLS (`rediss://`) and the same database for all instances serving the app and voice tools. Use separate databases for preview and production. Redis must support Lua scripts and `SET KEEPTTL`. Vercel returns HTTP 503 if storage is unavailable. A single local Node process works without Redis.

To exercise two processes locally, run `pnpm run test:shared-cart` with a local Redis server on port 6379 or specify `TEST_REDIS_PORT`. The test uses loopback only.

### Optional Shopify catalog

Set `SHOPIFY_STORE_DOMAIN` to the bare myshopify.com domain and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` to a public Storefront API token with product read access. Restart the server. A new cart snapshots up to 24 published USD products and 12 variants each, including the featured image when hosted on Shopify CDN. Leave both settings blank for the sample collection. Invalid settings produce a visible error. Cart changes and checkout remain simulated. Use a new session to refresh inventory. Product titles, short descriptions and available variants are shared with the model on tool reads. Use only public demo data.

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

## Start with Agora CLI

With Node.js 24, pnpm 9.15.9 and the authenticated Agora CLI, choose an existing project with RTC, Signaling and Conversational AI enabled. Replace `PROJECT_NAME` with its name.

```sh
agora init my-app --recipe agora-voice-shopping-assistant-demo --project "PROJECT_NAME"
cd my-app
pnpm install --frozen-lockfile
```

Keep the CLI-generated `.env.local`. Use the nine sample products or configure a read-only Shopify Storefront catalog. Voice cart tools require a reachable HTTPS `SHOPPING_TOOL_ORIGIN`. Checkout only previews a subtotal. Run `pnpm run dev` and open http://localhost:3000.

For an embedded preview, append `?embed=true` and delegate microphone access with `allow="microphone"` on an HTTPS iframe. Start voice explicitly. End the session before leaving. If microphone permissions or storage are blocked, open the demo in a new tab.
