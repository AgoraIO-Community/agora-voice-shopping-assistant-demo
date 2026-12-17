# Voice Shopping Assistant — Northline development preview

Browse nine fictional home, travel and audio products without microphone access. Choose Drift, select Lake and add one pair. Increase the quantity, reload and review the simulated checkout. Expect USD 158 and no payment or order. Carts expire one hour after creation. A local server without Redis also loses its carts on restart.

Choose **Talk to Jamie** to start voice shopping. The transcript opens next to the products on desktop and below them on a phone. The controls stay available while you browse. To compare products manually, choose **Compare** on two items. Select a color to see that finish before adding it to the cart.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For voice, copy `env.local.example` to `.env.local` only if absent. Configure `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Set `SHOPPING_TOOL_ORIGIN` to a public HTTPS origin that reaches the same deployment. Restart and choose **Talk to Jamie**. Without a reachable tool endpoint the assistant cannot manage the cart. The storefront does not require Shopify credentials.

Try “Compare this one with Relay for calls” and “Add one more of this color.” Click to decrease quantity and ask Jamie to check the total. Use `pnpm verify:store` for offline contract checks. Live voice and RTM require separate validation. Ask “Compare Drift and Relay for calls” or “Show two travel gifts under $100 each.” Jamie selects a comparison or shortlist using product IDs. The server validates the IDs and sends an RTM refresh. Agora continues the original turn with the tool result.

### Shared carts on Vercel

Set the server-only `REDIS_URL` in Vercel before deploying. Use a Redis 7 connection URL with TLS (`rediss://`) and the same database for all instances serving the app and voice tools. Use separate databases for preview and production. Redis must support Lua scripts and `SET KEEPTTL`. Vercel returns HTTP 503 if storage is unavailable. A single local Node process works without Redis.

To exercise two processes locally, run `pnpm run test:shared-cart` with a local Redis server on port 6379 or specify `TEST_REDIS_PORT`. The test uses loopback only.

### Optional Shopify catalog

Set `SHOPIFY_STORE_DOMAIN` to the bare myshopify.com domain and `SHOPIFY_STOREFRONT_ACCESS_TOKEN` to a public Storefront API token with product read access. Restart the server. A new cart snapshots up to 24 published USD products and 12 variants each, including the featured image when hosted on Shopify CDN. Leave both settings blank for the sample collection. Invalid settings produce a visible error. Cart changes and checkout remain simulated. Use a new session to refresh inventory. Product titles, short descriptions and available variants are shared with the model on tool reads. Use only public demo data.

## Adapt the demo

Edit the fictional products in `lib/northline.ts` and the voice guidance in `lib/northline-agent.ts`. Keep product facts server-owned. Browser actions and signed Agent tools both use `/api/store`. See [architecture](ARCHITECTURE.md) for authentication, RTM updates and state limits.

For a single-instance test, supply the public App ID at build and runtime, keep the certificate on the server and expose the app over HTTPS. Run `pnpm verify` with credentials configured and `pnpm verify:docker` with a running Docker daemon. Confirm no microphone prompt on load, select a color, start voice, interrupt Jamie and check the transcript. End and restart the conversation. Check for duplicate additions after retrying stale requests. Never use this simulated checkout to collect payment.
