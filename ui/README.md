# Adopted Agent UI source

Source: https://github.com/shczhen/agent-ui at revision `87f2dd6` ("Rebuild as one component set with Website, Liquid Glass and Film themes (#13)").

This directory holds the registry subset that the tool activity transcript needs: foundation tokens and base, `cn`, `control`, `pointer-light`, `theme-token`, `Surface`, `Button`, `Spinner`, `Status`, `SegmentedControl`, `Field` (with `Input` and `Textarea`), `AgentRun` (with `AgentStep`, `ToolStep`, `ApprovalStep`), `ApprovalRequest` and `Artifact`, plus the Liquid Glass theme for dialogs. Files keep their upstream paths under `ui/` so relative imports resolve unchanged.

Local adaptations:

- `themes/liquid-glass.css` omits the MiSans `@font-face` imports and font files. The repository does not bundle or download font assets, so the token font stack falls back to the installed Helvetica Neue / sans-serif faces.
- `styles.css` and `index.ts` import and export only this subset.
- `AgentRun` can keep a completed approval card open so the caller sees its outcome.
- `agent/voice-dock.css` is adopted unchanged. The dock markup lives in `components/agent-ui/voice-dock.tsx`, which follows the upstream `VoiceDock` structure and adds the shared Recipe demo controls for microphone selection, mute, end session, transcript visibility and Build Now; the upstream component is a documentation sample with fixed copy.

The page uses the Basic theme, whose tokens apply at `:root`. Base rules apply only within `.ui-root`. Dialogs opt into Liquid Glass with `data-ui-theme="liquid-glass"`. The upstream repository has no license file; no license audit is claimed.
