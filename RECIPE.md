# Voice Shopping Assistant — Northline development preview

Browse twelve fictional headphones without microphone access. Choose Drift, select Lake and add one pair. Increase the quantity, reload and review the simulated checkout. Expect USD 158 and no payment or order. The cart lasts up to one hour in a single server process and resets on restart.

Use Node 24 and pnpm 9.15.9. Run `pnpm install --frozen-lockfile` and `pnpm dev`. For voice, copy `env.local.example` to `.env.local` only if absent. Configure `NEXT_PUBLIC_AGORA_APP_ID` and server-only `NEXT_AGORA_APP_CERTIFICATE`. Set `SHOPPING_TOOL_ORIGIN` to a public HTTPS origin that reaches the same running process. Restart and choose **Talk to Jamie**. Without a reachable tool endpoint the assistant cannot manage the cart. The storefront does not require Shopify credentials.

Try “Compare this one with Relay for calls” and “Add one more of this color.” Click to decrease quantity and ask Jamie to check the total. Use `pnpm verify:store` for offline contract checks. Live voice and RTM require separate validation. Use one Node process for deployment. Multiple replicas and serverless instances cannot reliably share a cart. A Shopify development-store adapter is pending.

## Adapt the demo

Edit the fictional products in `lib/northline.ts` and the voice guidance in `lib/northline-agent.ts`. Keep product facts server-owned. Browser actions and signed Agent tools both use `/api/store`. See [architecture](ARCHITECTURE.md) for authentication, RTM updates and state limits.

For a single-instance test, supply the public App ID at build and runtime, keep the certificate on the server and expose the app over HTTPS. Run `pnpm verify` with credentials configured and `pnpm verify:docker` with a running Docker daemon. Confirm no microphone prompt on load, select a color, start voice, interrupt Jamie and check the transcript. End and restart the conversation. Check for duplicate additions after retrying stale requests. Never use this simulated checkout to collect payment.
