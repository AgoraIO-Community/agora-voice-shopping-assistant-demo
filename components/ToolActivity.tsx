'use client';

import { Fragment, useState, type ReactNode } from 'react';
import { AgentRun, AgentStep, ApprovalStep, ToolStep, type StepStatus } from '@/ui';
import { getScenarioPresentation } from '@/lib/presentation';
import { approvalDecisions, type ToolApproval, type ToolCallState } from '@/lib/tool-events';
import { formatDuration, groupToolRuns, toolRunStatus, toolRunSummary, type AnchorMessage, type ToolRun } from '@/lib/tool-runs';

export type ApprovalAnswer = 'approve' | 'decline';
/** Sends the caller's decision to the Agent. Absent after the call ends. */
export type ApprovalHandler = (approval: ToolApproval, answer: ApprovalAnswer) => Promise<void>;

const sourceBase = getScenarioPresentation().developer.sourceUrl + '/blob/main/';

function stepStatus(call: ToolCallState): StepStatus {
  if (!call.result) return 'active';
  return call.result.status === 'error' ? 'error' : 'complete';
}

function formatJson(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function ToolDetails({ call }: { call: ToolCallState }) {
  return (
    <div className="tool-details">
      <p className="tool-details-heading">Arguments from the LLM</p>
      <pre>{call.args ? formatJson(call.args) : '{}'}</pre>
      <p className="tool-details-heading">Result returned to the LLM</p>
      <pre>{call.result ? formatJson(call.result.content) : 'Waiting for the tool…'}</pre>
      {call.source ? (
        <a href={sourceBase + call.source} target="_blank" rel="noreferrer">
          View tool source<span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : null}
    </div>
  );
}

function ToolLabel({ call }: { call: ToolCallState }) {
  return (
    <code className="tool-label">{call.name}</code>
  );
}

function ApprovalView({ approval, decision, onDecision }: {
  approval: ToolApproval;
  decision: ToolApproval['decision'];
  onDecision?: ApprovalHandler;
}) {
  const [submitting, setSubmitting] = useState<ApprovalAnswer | null>(null);
  const [error, setError] = useState<ReactNode>(null);
  if (!onDecision && decision === 'requested') {
    return <AgentStep status="cancelled" summary="The follow-up was not answered before the call ended" description={approval.description} />;
  }
  const answer = async (choice: ApprovalAnswer) => {
    if (!onDecision) return;
    setSubmitting(choice);
    setError(null);
    try {
      await onDecision(approval, choice);
    } catch {
      setSubmitting(null);
      setError('Your answer could not be sent. Say yes or no instead.');
    }
  };
  // The decision is final only when the Agent's follow-up tool call reports it.
  const shown = decision !== 'requested' ? decision : submitting ? 'submitting' : 'requested';
  return (
    <ApprovalStep
      decision={shown}
      submittingAction={submitting === 'decline' ? 'reject' : 'approve'}
      title={approval.title}
      description={approval.description}
      consequence={approval.consequence}
      error={error}
      onApprove={() => answer('approve')}
      onReject={() => answer('decline')}
    />
  );
}

function ToolRunView({ run, decisions, onDecision }: {
  run: ToolRun;
  decisions: Map<string, ToolApproval['decision']>;
  onDecision?: ApprovalHandler;
}) {
  const status = toolRunStatus(run.calls, decisions);
  return (
    <div className="ui-root tool-activity">
      <AgentRun status={status} activity={status === 'running' ? 'using-tool' : undefined} duration={toolRunSummary(run.calls)}>
        {run.calls.map(call => {
          const approval = call.result?.approval;
          return (
            <Fragment key={call.id}>
              <ToolStep
                status={stepStatus(call)}
                summary={call.result?.summary ?? call.title}
                description={<ToolLabel call={call} />}
                duration={call.result ? formatDuration(call.result.durationMs) : undefined}
                details={<ToolDetails call={call} />}
              />
              {approval?.decision === 'requested' ? (
                <ApprovalView approval={approval} decision={decisions.get(approval.id) ?? 'requested'} onDecision={onDecision} />
              ) : null}
            </Fragment>
          );
        })}
      </AgentRun>
    </div>
  );
}

/** Transcript entries that show each tool run after the message it followed. */
export function toolTranscriptContent(calls: ToolCallState[], messages: AnchorMessage[], onDecision?: ApprovalHandler) {
  const decisions = approvalDecisions(calls);
  return groupToolRuns(calls, messages).map(run => ({
    id: run.id,
    afterMessageId: run.afterMessageId,
    content: <ToolRunView run={run} decisions={decisions} onDecision={onDecision} />,
  }));
}
