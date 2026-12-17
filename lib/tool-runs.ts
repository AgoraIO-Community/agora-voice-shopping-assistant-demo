import type { RunStatus } from '@/ui';
import type { ToolCallState } from './tool-events';

export type AnchorMessage = { id: string; createdAt?: number };

export type ToolRun = {
  id: string;
  /** Transcript message the run follows; undefined places it after the last message. */
  afterMessageId?: string;
  calls: ToolCallState[];
};

/**
 * Group tool calls into runs. A run holds the consecutive calls that started after the same
 * transcript message, so it appears where the Agent used the tools.
 */
export function groupToolRuns(calls: ToolCallState[], messages: AnchorMessage[]): ToolRun[] {
  const runs: ToolRun[] = [];
  for (const call of calls) {
    let anchor: AnchorMessage | undefined;
    for (const message of messages) {
      if ((message.createdAt ?? Number.POSITIVE_INFINITY) <= call.startedAt) anchor = message;
    }
    const last = runs.at(-1);
    if (last && last.afterMessageId === anchor?.id) {
      last.calls.push(call);
    } else {
      runs.push({ id: 'tool-run-' + call.id, afterMessageId: anchor?.id, calls: [call] });
    }
  }
  return runs;
}

export function toolRunStatus(calls: ToolCallState[], decisions: Map<string, string>): RunStatus {
  if (calls.some(call => !call.result)) return 'running';
  const waiting = calls.some(call => {
    const approval = call.result?.approval;
    return approval?.decision === 'requested' && decisions.get(approval.id) === 'requested';
  });
  if (waiting) return 'waiting';
  return calls.some(call => call.result?.status === 'error') ? 'failed' : 'succeeded';
}

export function formatDuration(ms: number): string {
  return ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s';
}

export function toolRunSummary(calls: ToolCallState[]): string {
  const finished = calls.map(call => call.result?.at).filter((at): at is number => at !== undefined);
  const elapsed = finished.length ? Math.max(...finished) - calls[0].startedAt : undefined;
  // The run collapses when it succeeds, so the header names the tool when there is only one.
  return [
    calls.length === 1 ? calls[0].name : calls.length + ' tool calls',
    elapsed !== undefined ? formatDuration(elapsed) : '',
  ].filter(Boolean).join(' · ');
}
