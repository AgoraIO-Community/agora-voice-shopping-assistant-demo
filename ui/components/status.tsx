import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export type VoiceState = "ready" | "listening" | "ended";
const voiceLabels: Record<VoiceState, string> = { ready: "Ready", listening: "Listening", ended: "Ended" };

/** A dot and a short label. Pass `state` alone to get the voice label for free. */
export function Status({
  tone = "neutral",
  className,
  state,
  children,
  ...props
}: ComponentProps<"span"> & { tone?: "neutral" | "success" | "danger"; state?: VoiceState }) {
  return (
    <span data-slot="status" data-tone={tone} data-state={state} className={cn("ui-status", className)} {...props}>
      {children ?? (state ? voiceLabels[state] : null)}
    </span>
  );
}
