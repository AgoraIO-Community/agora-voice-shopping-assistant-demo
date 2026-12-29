# Voice Shopping Assistant architecture

The page loads a fictional USD catalog without starting Agora. Generated product photography is in `public/collection.png`. An optional read-only Shopify snapshot replaces the fixtures at cart creation. Browser requests use a custom header and an HttpOnly SameSite cookie. The first read creates a random capability with an absolute one-hour lifetime. A local Node process can keep up to 1,000 carts in memory until restart. Vercel requires server-only `REDIS_URL`. Use one Redis database per deployment environment across the store, invite and tool routes.

The voice area and store are siblings in a responsive grid. The store stays mounted across startup, calls and restarts. The product list and transcript scroll independently. Auto-follow hides the transcript scrollbar across incoming messages. Scrolling back pauses follow and restores the scrollbar until the reader returns to the end. The transcript starts open in the left column on desktop and below the products on mobile. The shared dock toggles visibility without unmounting the transcript.

Both browser and Agent POST to `/api/store`. The browser supplies product and variant IDs. The server resolves facts and prices from `lib/northline.ts`. Each request applies changes to a private snapshot. `lib/cart-storage.ts` atomically checks the previous revision before replacing that snapshot. Redis uses a single-key Lua script and `SET KEEPTTL`. Conflicts return fresh state. Storage failures return 503 and never switch to a process-local cart. The UI serializes requests. The cart stores a checkout revision alongside its lines.

LandingPage starts Agora only after a user action. Token generation, RTM readiness, guarded RTC mount, microphone cleanup, renewal and the ten-minute stop flow retain their existing owners. With an HTTPS origin, invite binds the current cookie to a signed store-only tool ticket and RTM channel. The LLM receives the six tools in `lib/northline-agent.ts`. Without a configured tool origin Jamie offers general advice only.

Successful voice writes emit a best-effort RTM invalidation. A rejected SetQuantity on an existing cart emits a store.notice with an allowlisted reason and the cart revision. The browser reads the store and displays the notice only for that revision. On Vercel the server logs the reason and RTM publish outcome without the shopper’s words or cart identifiers. Only the expected publisher and channel trigger a fresh read. Window focus also refreshes. A missed event can leave the page stale until focus or reload. Explicit reconnect recovery and per-call revocation are pending. Checkout is simulated and no payments are collected.

The older read-only Global Catalog and simulated CRM routes remain for separate regression testing. The embedded shopper does not register them or access external merchant listings.

## Feedback survey

The standalone page offers three feedback entry points. Embedded previews hide the header and the pre-call request link but keep the post-call form. After a call ends, an inline form asks how the call went (Good, Okay or Poor, with the Agent UI SegmentedControl) and what the visitor wants to build. Under the start actions, "Don't see your use case?" opens a right-side drawer that asks only what they want to build. The header Feedback action opens the same drawer and includes the call question once a call has happened. Every form has an optional email for a reply. The form validates the answers locally and calls the delivery adapter in `lib/submit-feedback.ts`. The standalone adapter reports that feedback collection is unavailable. A host can supply a sender that reports success after delivery.

## Theme

The page always uses the Agent UI Basic theme in dark mode (`data-ui-mode="dark"` on the document root, regardless of the system setting): neutral dark canvas, solid bordered panels and one high-contrast primary action. Dialogs and drawers (FAQ, Inspector, Feedback and Build) use the Liquid Glass theme in dark mode: `components/ui/dialog.tsx` wraps them in `[data-ui-theme="liquid-glass"][data-ui-mode="dark"]` and marks the panel as `data-ui-surface="overlay"`, so the panel is a translucent sheet over the page. `styles/agent-ui-alignment.css` maps the older template tokens onto the active `--ui-*` tokens on the root and on every themed subtree, so existing components follow whichever theme applies.

## Shopping conversation

The Agent interprets the shopper’s speech, asks for clarification and decides which tool to call. The browser displays the conversation without uploading a second transcript to the store. A tool ticket authenticates the session. It cannot prove the shopper’s intent.

ReadStore provides optional context. SearchStore filters by category or product keyword, availability and per-item USD budget. Each search replaces the previous set of candidates and returns a searchId. DisplayProducts validates picks against that search and applies the same constraints to comparisons with an active search. A variant ID in the product list resolves to its parent after stock and price checks. For display requests, only the separate variant parameter in detail selects an option. Search and display responses include product facts and eligible options.

The signed response lists the resolved selection and existing lines in `store.quantityTargets`. When the shopper names an option for an unselected product in detail or the only result of a voice search, the browser compares complete catalog labels against the final local user transcript. Only one unambiguous, available match qualifies. The browser sends the variant ID, channel, turn and revision to the cookie-bound `/api/store/option` endpoint. It sends no transcript and cannot change the cart through this endpoint. Signed Agent callbacks cannot submit option observations.

A signed SetQuantity request for the same new line can select and add in a single revision when the product, channel, variant and revision match and the option is still within stock and budget limits. This cannot replace a manual choice. The observation closes on the next response or user turn, expires after 12 seconds and is cleared on a store write. A separate generation check guards races with closure in Redis and local memory. No second RTM event is needed. Naming an option does not establish purchase intent. Jamie must distinguish a preview from a cart request.

Jamie is instructed to select an explicit option missing from quantityTargets with DisplayProducts detail first, then use the new revision to set the total. Recovery allows one retry after correcting the state. If the quantity already matches, report the cart without writing again. Zero removes a line. ShowCart displays the lines and total. On a conflict re-read the store. If a choice is ambiguous, ask and wait. Test both single-utterance and multi-turn choices, including unsupported colors, stale updates and previews.

Only an explicit demo checkout request calls ReviewCheckout. It accepts a revision and shares the browser button's checkout action. A successful commit opens the cart and sets checkoutRevision to the new revision. The page brings the summary into view after refetch. Reads and reloads preserve it. Every other successful write invalidates it. Empty carts and stale requests cannot start a review. When a voice review only opens the summary of an already visible cart, the same channel can edit an existing line using the immediately preceding cart revision. The server still checks the current revision at commit. Any intervening store write clears this allowance. The summary uses server prices and quantities and has no order, payment or personal information fields.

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
