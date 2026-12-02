'use client';

// Adopted from shczhen/agent-ui ui/agent/voice-dock.tsx (revision 87f2dd6), reduced to three controls:
// microphone, end session and the Build Now call to action. The browser's default microphone is used;
// the voice state is announced to screen readers and shown by the Agent signal beside the transcript.
import type { MouseEventHandler } from 'react';
import { Mic, MicOff, PhoneOff } from 'lucide-react';
import { Button, Surface, cn } from '@/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { VoiceState } from '@/components/status';

export interface VoiceDockProps {
  state: VoiceState;
  micEnabled: boolean;
  disabled?: boolean;
  ending?: boolean;
  micPending?: boolean;
  onToggleVoice: () => void;
  onEnd: () => void;
  onBuild: MouseEventHandler<HTMLButtonElement>;
  className?: string;
}

export function VoiceDock({
  state,
  micEnabled,
  disabled = false,
  ending = false,
  micPending = false,
  onToggleVoice,
  onEnd,
  onBuild,
  className,
}: VoiceDockProps) {
  const micLabel = micEnabled ? 'Mute microphone' : 'Unmute microphone';
  return (
    <Surface
      role="panel"
      ariaRole="group"
      className={cn('ui-voice-dock demo-voice-dock', className)}
      data-slot="voice-dock"
      data-voice-state={state}
      aria-label="Voice session controls"
    >
      <span className="ui-sr-only" role="status">
        {ending ? 'Ending session' : micEnabled ? 'Microphone on' : 'Microphone muted'}
      </span>
      <div className="ui-voice-dock-actions demo-voice-dock-call">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              icon
              variant="secondary"
              aria-label={micLabel}
              data-muted={!micEnabled || undefined}
              disabled={disabled || ending || micPending || state === 'ended'}
              onClick={onToggleVoice}
            >
              {micEnabled ? <Mic aria-hidden="true" /> : <MicOff aria-hidden="true" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{micLabel}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button icon variant="secondary" disabled={ending || state === 'ended'} aria-label="End voice session" onClick={onEnd}>
              <PhoneOff aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>End session</TooltipContent>
        </Tooltip>
        <Button variant="primary" onClick={onBuild}>Build Now</Button>
      </div>
    </Surface>
  );
}
