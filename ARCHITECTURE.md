# Voice Shopping Assistant architecture

The page loads a fictional USD catalog without starting Agora. Generated product photography is in `public/collection.png`. An optional read-only Shopify snapshot replaces the fixtures at cart creation. Browser requests use a custom header and an HttpOnly SameSite cookie. The first read creates a random capability with an absolute one-hour lifetime. A local Node process can keep up to 1,000 carts in memory until restart. Vercel requires server-only `REDIS_URL`. Use one Redis database per deployment environment across the store, invite and tool routes.

The voice area and store are siblings in a responsive grid. The store stays mounted across startup, calls and restarts. The product list and transcript scroll independently. The transcript starts open in the left column on desktop and below the products on mobile. The shared dock toggles visibility without unmounting the transcript.

Both browser and Agent POST to `/api/store`. The browser supplies product and variant IDs. The server resolves facts and prices from `lib/northline.ts`. Each request applies changes to a private snapshot. `lib/cart-storage.ts` atomically checks the previous revision before replacing that snapshot. Redis uses a single-key Lua script and `SET KEEPTTL`. Conflicts return fresh state. Storage failures return 503 and never switch to a process-local cart. The UI serializes requests. Review is a local summary of one revision, with no external effects.

LandingPage starts Agora only after a user action. Token generation, RTM readiness, guarded RTC mount, microphone cleanup, renewal and the ten-minute stop flow retain their existing owners. With an HTTPS origin, invite binds the current cookie to a signed store-only tool ticket and RTM channel. The LLM receives the five tools in `lib/northline-agent.ts`. ReadStore returns current selection and cart. Preferences live in conversation history. Without tool configuration Jamie offers general advice only.

Voice writes emit a best-effort RTM invalidation. Only the expected publisher and channel trigger a fresh read. Window focus also refreshes. A missed event can leave the page stale until focus or reload. Explicit reconnect recovery and per-call revocation are pending. Checkout is simulated and no payments are collected.

The older read-only Global Catalog and simulated CRM routes remain for separate regression testing. The embedded shopper does not register them or access external merchant listings.

## Feedback survey

The page asks for feedback in three places. After a call ends, an inline form asks how the call went (Good, Okay or Poor, with the Agent UI SegmentedControl) and what the visitor wants to build. Under the start actions, "Don't see your use case?" opens a right-side drawer that asks only what they want to build. The header Feedback action opens the same drawer and includes the call question once a call has happened. Every form has an optional email for a reply. The form validates the answers locally and calls the delivery adapter in `lib/submit-feedback.ts`. The standalone adapter reports that feedback collection is unavailable. A host can supply a sender that reports success after delivery.

## Theme

The page always uses the Agent UI Basic theme in dark mode (`data-ui-mode="dark"` on the document root, regardless of the system setting): neutral dark canvas, solid bordered panels and one high-contrast primary action. Dialogs and drawers (FAQ, Inspector, Feedback and Build) use the Liquid Glass theme in dark mode: `components/ui/dialog.tsx` wraps them in `[data-ui-theme="liquid-glass"][data-ui-mode="dark"]` and marks the panel as `data-ui-surface="overlay"`, so the panel is a translucent sheet over the page. `styles/agent-ui-alignment.css` maps the older template tokens onto the active `--ui-*` tokens on the root and on every themed subtree, so existing components follow whichever theme applies.

## Waiting feedback

Keep tool results on the managed model turn. Static fillers are disabled after a live regression. Do not inject separate Speak requests. Use DisplayProducts to generate panels from server-validated IDs.

## Read-only diagnostics

GET /api/catalog/search and GET /api/catalog/product remain available for diagnostics and HTTP regression checks. The public page does not call these routes. lib/shopify-catalog.ts validates inputs, injects the UCP profile and buyer-selected market context, applies a 12-second deadline and normalizes fresh product data. Both routes and upstream fetches use no-store.

## Session time limit

LandingPage enforces a ten-minute browser session deadline from successful startup. It reuses the manual stop flow, checks wall time every second and on focus/visibility changes, and retries failed stops every five seconds. Successful stop retains the transcript and shows a timeout notice; starting again resets the deadline. Effect cleanup removes the timer/listeners. This is not a server-side usage cap: closed pages, suspended devices and network failures can delay Agent shutdown.

The conversation header shows a small, muted countdown (10:00 left) immediately before the connection status. The last minute is highlighted, with an automatic-stop notice for screen readers. At the deadline the timer stays at 00:00 until stopping succeeds. Screen readers do not announce every tick.

## Token lifetime compatibility

Browser RTC/RTM tokens and server-side Agent/REST tokens use the shared ten-minute `TOKEN_LIFETIME_SECONDS` duration. Token builders take durations, not Unix expiry timestamps. Keep the App Certificate and ConvoAI-capable REST tokens on the server.

The Agent start/stop routes explicitly mint tokens with `ConvoAITokenBuilder.buildToken` and pass the supported SDK `authToken` / session `token` options. This avoids the `agora-agents` 2.14.0 / `agora-token` 2.0.7 positional-argument mismatch: the SDK helper otherwise treats publisher role `1` as a one-second token lifetime. Do not patch installed dependencies or add blanket overrides. `verify:api` exercises the real SDK serialization with intercepted network transport, decodes and verifies actual signed tokens, and checks a 600-second lifetime for browser, REST start, Agent RTC/RTM and REST stop tokens. Revisit the explicit-token compatibility path only after an upstream SDK correction passes this regression and live acceptance.
