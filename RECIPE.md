# Voice Shopping Assistant — Northline development preview

Browse nine fictional home, travel and audio products without microphone access. Choose Drift, select Lake and add one pair. Increase the quantity, reload and review the simulated checkout. Expect USD 158 and no payment or order. Carts expire one hour after creation. A local server without Redis also loses its carts on restart.

Choose **Talk to Jamie** to start voice shopping. The transcript opens next to the products on desktop and below them on a phone. The controls stay available while you browse. To compare products manually, choose **Compare** on two items. Select a color to see that finish before adding it to the cart.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For voice, copy `env.local.example` to `.env.local` only if absent. Configure `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Set `SHOPPING_TOOL_ORIGIN` to a public HTTPS origin that reaches the same deployment. Restart and choose **Talk to Jamie**. Without a reachable tool endpoint the assistant cannot manage the cart. The storefront does not require Shopify credentials.

### Try a voice-only shopping trip

After **Talk to Jamie**, try these requests in order without clicking a product.

1. “Compare two headphones for calls under $100 each.” Expect Drift and Relay side by side. “Suggest two travel gifts under $100 each” asks for a shortlist instead.
2. “Show Drift in Cream.” Then “Switch to Lake.” Check the photo and selected color. If the color is unclear, name a listed option before asking for a quantity.
3. “Put two of this color in my cart.” Ask “What's in my cart?” Expect two Lake pairs for USD 158.
4. “Preview the demo checkout.” The cart shows the simulated summary automatically. “Make that one pair” changes the subtotal to USD 79 and dismisses the previous review. No order, payment or personal details are involved.

A manual selection also works with voice. Jamie interprets the conversation. The store checks the catalog, search scope, budget, stock, selected option and revision. If Jamie asks for clarification, name the product, option and quantity. On an open product without a selection, the browser can send a uniquely mentioned option ID to the same app without sending the transcript. A matching signed add request can then select and add together.

If a voice cart update fails, look above the products for a message. Check the cart before retrying. For a missing option, select it on the product page and tap **Add to cart** once.

Use `pnpm verify:store` for offline signed tool checks. Live speech recognition, model choices and RTM delivery need separate testing.

For a separate voice check, try “I'm after a couple of desk gifts” and then “How do those stack up against each other?” Expect picks first and a comparison second. Open the Summit Bottle and say “Change it to teal” followed by “Two just like that.” Expect clarification and an unchanged cart. Say “Mint, please. Add two.” Check the Mint photo and USD 68 before asking “Let me see the mock checkout.” Also try requesting two backpacks and answering the color question in the next turn. Expect one addition of the chosen option. Check the transcript, signed calls and screen for the same session.

### Shared carts on Vercel

Set the server-only `REDIS_URL` in Vercel before deploying. Use a Redis 7 connection URL with TLS (`rediss://`) and the same database for all instances serving the app and voice tools. Use separate databases for preview and production. Redis must support Lua scripts and `SET KEEPTTL`. Vercel returns HTTP 503 if storage is unavailable. A single local Node process works without Redis.

To exercise two processes locally, run `pnpm run test:shared-cart` with a local Redis server on port 6379 or specify `TEST_REDIS_PORT`. The test uses loopback only.

### Optional Shopify catalog

Set `SHOPIFY_STORE_DOMAIN` to the bare myshopify.com domain and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` to a public Storefront API token with product read access. Restart the server. A new cart snapshots up to 24 published USD products and 12 variants each, including the featured image when hosted on Shopify CDN. Leave both settings blank for the sample collection. Invalid settings produce a visible error. Cart changes and checkout remain simulated. Use a new session to refresh inventory. Product titles, short descriptions and available variants are shared with the model on tool reads. Use only public demo data.

## Adapt the demo

Edit the fictional products in `lib/northline.ts` and the voice guidance in `lib/northline-agent.ts`. Keep product facts server-owned. Browser actions and signed Agent tools both use `/api/store`. See [architecture](ARCHITECTURE.md) for authentication, RTM updates and state limits.

For a single-instance test, supply the public App ID at build and runtime, keep the certificate on the server and expose the app over HTTPS. Run `pnpm verify` with credentials configured and `pnpm verify:docker` with a running Docker daemon. Confirm no microphone prompt on load, select a color, start voice, interrupt Jamie and check the transcript. End and restart the conversation. Check for duplicate additions after retrying stale requests. Never use this simulated checkout to collect payment.

## Start with Agora CLI

With Node.js 24, pnpm 9.15.9 and the authenticated Agora CLI, choose an existing project with RTC, Signaling and Conversational AI enabled. Replace `PROJECT_NAME` with its name.

```sh
agora init my-app --recipe agora-voice-shopping-assistant-demo --project "PROJECT_NAME"
cd my-app
pnpm install --frozen-lockfile
```

Keep the CLI-generated `.env.local`. Use the nine sample products or configure a read-only Shopify Storefront catalog. Voice cart tools require a reachable HTTPS `SHOPPING_TOOL_ORIGIN`. Checkout only previews a subtotal. Run `pnpm run dev` and open http://localhost:3000.

For an embedded preview, append `?embed=true` and delegate microphone access with `allow="microphone"` on an HTTPS iframe. Start voice explicitly. End the session before leaving. If microphone permissions or storage are blocked, open the demo in a new tab.
