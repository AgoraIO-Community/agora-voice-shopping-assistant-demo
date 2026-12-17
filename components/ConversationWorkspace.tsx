'use client';

import { useState, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { AgentSignal } from './AgentSignal';
import { Button } from './ui/button';
import { SIGNAL_COPY, type AgentSignalSnapshot } from '@/lib/agent-signal';
import type { InspectionSnapshot } from '@/lib/inspection';
import type { ScenarioPresentation } from '@/lib/presentation';

export function ConversationWorkspace({
  children,
  activity,
  scenario,
  inspection,
}: {
  children: ReactNode;
  activity: AgentSignalSnapshot;
  scenario: ScenarioPresentation;
  inspection: InspectionSnapshot;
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
  return (
    <div className="demo-workspace demo-workspace-session">
      <div className="demo-main-content">{children}</div>
      {inspection.lifecycle !== 'ended' && <aside className="demo-sidebar" aria-label={`${scenario.name} activity`}>
        <section className="demo-agent" aria-label="Agent activity">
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
          <AgentSignal activity={activity} paused={paused} />
          <div
            className="demo-agent-copy"
            role="status"
          >
            <h2>{muted && activity.state === 'listening' ? 'Mic muted' : copy.title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
        </section>
      </aside>}
    </div>
  );
}
