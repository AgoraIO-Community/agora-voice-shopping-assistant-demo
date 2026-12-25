'use client';

import { useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { AgentSignal } from './AgentSignal';
import { Button } from './ui/button';
import { SIGNAL_COPY, type AgentSignalSnapshot } from '@/lib/agent-signal';
import type { InspectionSnapshot } from '@/lib/inspection';
import type { ScenarioPresentation } from '@/lib/presentation';
import type { StoreView } from '@/lib/northline';
import { getNorthlineVoiceSuggestions } from '@/lib/northline-voice-suggestions';
import { TrySayingPrompt } from './TrySayingPrompt';

export function ConversationWorkspace({
  children,
  activity,
  scenario,
  inspection,
  store,
  ending = false,
}: {
  children: ReactNode;
  activity: AgentSignalSnapshot;
  scenario: ScenarioPresentation;
  inspection: InspectionSnapshot;
  store?: StoreView;
  ending?: boolean;
}) {
  const [paused, setPaused] = useState(false);
  const copy = SIGNAL_COPY[activity.state];
  const muted = inspection.lifecycle === 'live' && inspection.microphoneState === 'muted';
  const description = muted
    ? activity.state === 'speaking'
      ? 'Unmute to interrupt or reply.'
      : 'Unmute when you’re ready to speak.'
    : activity.state === 'error'
      ? 'Open Inspector for details.'
      : '';
  const suggestions = getNorthlineVoiceSuggestions({
    store,
    agentTurn: activity.agentTurn,
    hasUserTurn: activity.hasUserTurn,
  });
  const showSuggestions =
    !ending &&
    inspection.lifecycle === 'live' &&
    (activity.state === 'listening' || activity.state === 'idle') &&
    activity.micEnabled &&
    activity.connectionHealthy === true &&
    !activity.userSpeaking;
  return (
    <div className="demo-workspace demo-workspace-session">
      <div className="demo-main-content">{children}</div>
      {inspection.lifecycle !== 'ended' && <aside className="demo-sidebar" aria-label={`${scenario.name} activity`}>
        <section className="demo-agent" aria-label="Agent activity">
          {!showSuggestions && (
            <div className="demo-agent-control">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={
                  paused ? 'Resume Agent animation' : 'Pause Agent animation'
                }
                aria-pressed={paused}
                onClick={() => setPaused((value) => !value)}
              >
                {paused ? <Play /> : <Pause />}
              </Button>
            </div>
          )}
          {!showSuggestions && <AgentSignal activity={activity} paused={paused} />}
          <div className={showSuggestions ? 'demo-agent-copy demo-agent-copy-suggestions' : 'demo-agent-copy'} role="status">
            {showSuggestions ? (
              <TrySayingPrompt suggestions={suggestions} turnId={activity.agentTurn?.id} />
            ) : (
              <>
                <h2>{muted && activity.state === 'listening' ? 'Mic muted' : copy.title}</h2>
                {description ? <p>{description}</p> : null}
              </>
            )}
          </div>
        </section>
      </aside>}
    </div>
  );
}
