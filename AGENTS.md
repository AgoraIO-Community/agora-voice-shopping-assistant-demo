# Agent Development Guide

Northline is a demo general store with optional Agora voice shopping.

## Shared scenario UI requirements

1. **Open the main page directly**: show the scenario explanation and task-specific start action inline. Do not add an introductory dialog, automatic welcome overlay, or Preview first step. Connecting, errors and retry feedback stay inline. Loading the page must not start a session or request microphone access.
2. **Keep the public scenario identity visible**: the public scenario name and short purpose remain visible on desktop and mobile from first load and throughout the session. The header and main heading use the same public name. Keep internal numeric IDs out of visible page and Build copy. Activity status must not replace the scenario name. In `?embed=true` mode, hide the demo header, Build actions and pre-call use-case request. The host provides an accessible page title and a link to the tutorial. On mobile the host hides its introduction, so the demo content must make the scenario clear on its own. Keep post-call feedback available.
3. **Use our UIkit components**: adopt actual component source and accompanying theme/styles from [shczhen/agent-ui](https://github.com/shczhen/agent-ui), connected to real session data and actions. Preserve source provenance and RTC/RTM ownership.

Inspect desktop/mobile direct entry, reload and inline startup failure/retry states. Confirm there is no introductory overlay and that the main start control directly starts the existing session flow. Inspect actual screenshots before acceptance. Inspector, Build and the coach phrasebook open only on explicit user actions.

For transcript changes, verify desktop/mobile live text growth, hidden arrivals and showing the conversation again. Restore following only if it was active before hiding; preserve deliberate history reading and verify that Scroll to end resumes following.

This direct-entry rule applies to the base template and all scenarios. It supersedes earlier introductory-dialog requirements and per-scenario exceptions. Keep this self-contained section synchronized with the workspace SCENARIO_UI_RULES.md.

## Store boundaries

Keep the transcript open by default in its own area beside or below the shop. The store must remain mounted and usable during a call. Check that opening the transcript leaves comparison images, prices and voice controls unobstructed.

Use USD fixtures or read-only Shopify development store snapshots. Keep Global Catalog diagnostics separate. Never import merchant facts or images into fixtures or collect payment.

## Repository language

Maintain `README.md` in English, `README.zh-CN.md` in Simplified Chinese, and `README.ja.md` in Japanese. These localized README files are an explicit exception to the English-only rule below. Keep all three READMEs aligned on features, setup, deployment, FAQ and limitations, with reciprocal language links. Documentation language does not change the application or Agent language.

Use English for repository content, including documentation, code comments, UI copy and examples. Keep future additions and edits free of Chinese text.

## Start here

Read [README.md](README.md) for setup and shopping, [ARCHITECTURE.md](ARCHITECTURE.md) for transport/tool ownership, and [RECIPE.md](RECIPE.md) for the public recipe.

Use Node.js 24 from .nvmrc and pnpm 9.15.9. Install with pnpm install --frozen-lockfile. Copy env.local.example to .env.local only when absent; never overwrite existing credentials. Run pnpm run doctor, pnpm run dev and pnpm run verify. Container checks use pnpm run verify:docker separately.

## Runtime ownership

- components/LandingPage.tsx owns token/invite bootstrap, RTM, renewal, stop and current-page state.
- components/ConversationComponent.tsx owns guarded RTC/toolkit initialization, transcripts and hook-owned media.
- lib/northline-agent.ts defines Jamie’s prompt and the six signed store tools. The outbound prompt and CRM are legacy diagnostic code.
- components/Northline.tsx and app/api/store share selection, keyword search and cart state through lib/northline-store.ts. Verify stock, variant and revision on the server. Keep productId and variantId distinct. Keep language understanding in the Agent. Send only structured store operations to the server. Bind picks to the current searchId. Require selection before creating a new cart line. On an unselected detail or sole voice search result, a matching browser option ID and signed quantity request may select and add atomically. Keep the browser-only /api/store/option route outside the tool tunnel. Never send transcripts to the store. Keep quantityTargets limited to the resolved selection and existing lines. Test both combined and multi-turn requests against an unresolved choice. Test model choices in a separate authorized voice run. Use picks for suggestions and compare for explicit comparisons. ReviewCheckout and the cart button share a revision-bound simulated summary.
- Voice changes publish store.changed on the existing RTM channel. Refetch authoritative state. Never send cart credentials in event bodies.
- lib/shopify-config.ts and lib/shopify-catalog.ts own the fixed official endpoint, profile/token, diagnostic queries and normalization.
- components/DemoFeedback.tsx owns feedback: an inline form after a call ends (how the call went, what you want to build), a "Don't see your use case?" link under the start actions, and the header Feedback drawer. lib/demo-feedback.ts validates answers. lib/submit-feedback.ts is the delivery adapter supplied by the host.
- The page always uses the Agent UI Basic theme in dark mode (`data-ui-mode="dark"` on the document root); dialogs use Liquid Glass dark. components/ui/dialog.tsx renders every dialog and drawer inside the Liquid Glass theme with `data-ui-surface="overlay"`. styles/agent-ui-alignment.css maps the older template tokens onto the active `--ui-*` tokens; keep it the last stylesheet. The document root also carries `.ui-root`, which Agent UI controls need for their sizing variables. The voice dock in components/agent-ui/voice-dock.tsx uses the shared microphone selector, mute and unmute, end session, and transcript visibility controls. The header keeps one Build Now button for the deployment analytics overlay.
- components/ScenarioFaq.tsx owns the FAQ drawer and usage answers; styles/faq.css owns its scrolling and transitions. The header trigger shares the existing Dialog root with the drawer in LandingPage.
- app/api owns token/invite/stop and diagnostic read-only Catalog routes.
- Inspector, Build, the adopted UIkit source and Docker remain supported.

## Preserve these contracts

- LandingPage owns the ten-minute browser session deadline and reuses the guarded stop flow. Preserve wall-time checks on focus/visibility, five-second stop retries, cleanup, transcript retention and reset on restart. This is not a server-side usage cap.

The conversation header shows a small, muted countdown (Demo ends in 10:00) immediately before the connection status. The last minute is highlighted, with an automatic-stop notice for screen readers. At the deadline the timer stays at 00:00 until stopping succeeds. Screen readers do not announce every tick.

- lib/cart-storage.ts uses server-only REDIS_URL on Vercel and across replicas. Keep in-memory carts for single-process local runs. Preserve the one-hour TTL and atomic revision checks. Exercise both workers with pnpm run test:shared-cart against local Redis.
- Browser reads create an expiring HttpOnly cart cookie before voice. Voice startup binds an existing cart only when an HTTPS tool origin is configured.
- Preserve RtcTokenBuilder.buildTokenWithRtm, RTM identity/UID matching and RTM readiness before RTC/toolkit mount.
- Keep the isReady StrictMode guard and stable RTC client ref. useJoin owns leave, the microphone hook owns track cleanup, and usePublish owns publication. Never manually close a hook-owned track or disable React StrictMode.
- Remap the toolkit's local uid=0 sentinel and retain interrupted turns.
- Keep products and cart on the storefront during and after a voice session. Keep transcripts available separately.
- Keep FAQ in the upper-right header beside Inspector. Open it only on request in a right-side drawer. Preserve keyboard focus, Escape/backdrop dismissal and internal scrolling.
- Keep Build Now in the header throughout the experience. Use the X at the end of the voice dock to end the conversation.
Keep tool results on the managed model turn. Static fillers are disabled after a live regression. Do not inject separate Speak requests. Use DisplayProducts to generate panels from server-validated IDs.
- Use synchronous HTTP tools for Shopify MCP: the native MCP validator rejects successful structuredContent-only replies that omit content. The adapter supplies UCP metadata; the inline adapter defaults the delivery country to US and accepts currency preferences when supplied. An empty price object represents an uncapped search. Preserve typed object substitution for price filters.
- Keep real Shopify diagnostics read-only. Only simulated cart changes and checkout review are supported.
- Use fresh Catalog replies, no-store requests/responses and original merchant image URLs. Do not cache results, re-host images or copy live listings into fixtures.
- lib/shopify-market.ts owns diagnostic market validation and currency-specific budget conversion. Prices use currency minor units. Unknown price/stock remains unknown; inferred descriptions are not verified specifications. The merchant confirms final totals and delivery.
- NEXT_PUBLIC_AGORA_APP_ID is public and required at build/runtime. NEXT_AGORA_APP_CERTIFICATE and any optional SHOPIFY_CATALOG_ACCESS_TOKEN stay server-only. Local trials may use Shopify's hosted example UCP profile.
- Retain source attribution and licenses.

## Public presentation ownership

`lib/presentation.ts` owns the single public `name`, purpose and summary. The header and main heading both render that name; `app/layout.tsx` derives browser metadata from it. There is no separate headline field. Internal IDs stay available for diagnostics and configuration, without being rendered as public identity text.

## Verification and maintenance

Run pnpm run verify for repository checks, lint, types, mocked startup, Shopify HTTP/error cases, tool activity events and the CRM approval flow, feedback form validation, transcript/Inspector/prompt checks and build. Keep real Catalog traffic, screenshots, simulated media, human speech and Docker evidence distinct.

Inspect actual desktop/mobile screenshots after visible changes. Transcript changes also need live growth, hidden arrivals, paused history and Scroll to end checks.

Keep README.md, AGENTS.md, RECIPE.md and the conversation contract in ARCHITECTURE aligned with behavior. Contributor instructions are consolidated here; no layered AI document tree is required.

## Git Conventions

### Commit messages — conventional commits

- **Format:** `type: description` or `type(scope): description`
- **Types:** `feat:` (new feature), `fix:` (bug fix), `chore:` (maintenance, version bumps), `test:` (test additions/changes), `docs:` (documentation)
- **Scoped variant:** `feat(scope):`, `fix(scope):` — e.g. `feat(api): add stop-conversation status flag`
- **Lowercase after prefix** — `feat: add feature`, not `feat: Add feature`
- **Present tense** — "add feature", not "added feature"
- **PR number appended** — `feat: add feature (#123)`

### Branch names

- **Format:** `type/short-description` — lowercase, hyphen-separated
- **Types match commit types:** `feat/`, `fix/`, `chore/`, `test/`, `docs/`
- **Examples:** `feat/agent-metrics`, `fix/transcript-uid`, `docs/progressive-disclosure`

### General rules

- **No AI tool names** — never mention claude, cursor, copilot, cody, aider, gemini, codex, chatgpt, or gpt-3/4 in commit messages or PR descriptions.
- **No Co-Authored-By trailers** — omit AI attribution lines.
- **No `--no-verify`** — let git hooks run normally.
- **No git config changes** — do not modify `user.name` or `user.email`.

Local edits and verification do not authorize a commit. A commit does not authorize a push or GitHub write; each needs an explicit current-conversation request. Never change Git identity or bypass hooks.

## Typography

Use the installed Helvetica Neue/sans-serif fallback and keep the shared font tokens consistent with global/form-control styles. Do not bundle or download font assets. Preserve UI source attribution and other third-party notices. Check desktop/mobile rendering after typography changes.

## npm scaffold releases

The application remains private. In the upstream Community repository, `pnpm run npm:build` creates the separate public creator package and `pnpm run npm:test` tests the installed tarball offline. Generated projects omit `scripts/npm/`, those two npm scripts, the npm release workflow, the official production deployment workflow and maintainer-only release documentation. They retain application verification, general CI and Docker verification. See the upstream [release setup](https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/docs/npm-release.md) for publishing and official website deployment. The official deployment workflow filters main updates by runtime/build paths and calls CI before publishing; README-only updates do not deploy. Keep native Vercel Git deployment disconnected for the official site. Do not publish or change remote configuration without separate authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
