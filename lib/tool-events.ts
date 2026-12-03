// Tool activity events published to the browser over Agora Signaling (RTM).
// The shapes follow the AG-UI tool call events (https://docs.ag-ui.com/concepts/events):
// TOOL_CALL_START, TOOL_CALL_ARGS, TOOL_CALL_END and TOOL_CALL_RESULT, linked by toolCallId.
// The managed Agent runs the LLM, so the tool route only learns about a call when the
// request arrives. It emits the start, arguments and end together, then the result.

export const TOOL_EVENT_TYPES = ['TOOL_CALL_START', 'TOOL_CALL_ARGS', 'TOOL_CALL_END', 'TOOL_CALL_RESULT'] as const;
export type ToolEventType = typeof TOOL_EVENT_TYPES[number];

export type ToolApproval = {
  /** Stable id shared by the request and its confirmation. */
  id: string;
  decision: 'requested' | 'approved' | 'rejected';
  title: string;
  description: string;
  consequence: string;
  decisionTicket?: string;
};

export type ToolCallMetadata = {
  /** Repository path of the code that implements the tool. */
  source: string;
  /** Short human-readable label for the call. */
  title: string;
};

export type ToolResultMetadata = {
  status: 'complete' | 'error';
  /** One-line outcome shown before the raw result. */
  summary: string;
  durationMs: number;
  approval?: ToolApproval;
};

export type ToolCallStartEvent = {
  type: 'TOOL_CALL_START';
  toolCallId: string;
  toolCallName: string;
  timestamp: number;
  metadata: ToolCallMetadata;
};
export type ToolCallArgsEvent = { type: 'TOOL_CALL_ARGS'; toolCallId: string; delta: string; timestamp: number };
export type ToolCallEndEvent = { type: 'TOOL_CALL_END'; toolCallId: string; timestamp: number };
export type ToolCallResultEvent = {
  type: 'TOOL_CALL_RESULT';
  messageId: string;
  toolCallId: string;
  role: 'tool';
  /** The JSON reply returned to the LLM, truncated for display. */
  content: string;
  timestamp: number;
  metadata: ToolResultMetadata;
};
export type ToolEvent = ToolCallStartEvent | ToolCallArgsEvent | ToolCallEndEvent | ToolCallResultEvent;

/** Keep each Signaling message well below the 32 KB message limit. */
export const TOOL_CONTENT_LIMIT = 6000;

export function truncateToolContent(value: string): string {
  return value.length > TOOL_CONTENT_LIMIT ? value.slice(0, TOOL_CONTENT_LIMIT) + '\n… (truncated)' : value;
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isTime = (value: unknown): value is number => Number.isSafeInteger(value);

function isApproval(value: unknown): value is ToolApproval {
  const approval = value as ToolApproval | null;
  return !!approval && isString(approval.id) && isString(approval.title) && isString(approval.description) &&
    isString(approval.consequence) && ['requested', 'approved', 'rejected'].includes(approval.decision);
}

export function isToolEvent(value: unknown): value is ToolEvent {
  const event = value as ToolEvent | null;
  if (!event || !isString(event.toolCallId) || !isTime(event.timestamp)) return false;
  switch (event.type) {
    case 'TOOL_CALL_START':
      return isString(event.toolCallName) && !!event.metadata &&
        isString(event.metadata.source) && isString(event.metadata.title);
    case 'TOOL_CALL_ARGS':
      return isString(event.delta);
    case 'TOOL_CALL_END':
      return true;
    case 'TOOL_CALL_RESULT':
      return isString(event.messageId) && isString(event.content) && !!event.metadata &&
        (event.metadata.status === 'complete' || event.metadata.status === 'error') &&
        isString(event.metadata.summary) && isTime(event.metadata.durationMs) &&
        (event.metadata.approval === undefined || isApproval(event.metadata.approval));
    default:
      return false;
  }
}

export type ToolCallState = {
  id: string;
  name: string;
  title: string;
  source: string;
  startedAt: number;
  args: string;
  ended: boolean;
  /** Decision acknowledged for this request in the browser. */
  callerDecision?: 'approved' | 'rejected';
  result?: {
    content: string;
    status: 'complete' | 'error';
    summary: string;
    durationMs: number;
    approval?: ToolApproval;
    at: number;
  };
};

/**
 * Fold one event into the ordered call list. Events for one toolCallId may arrive out of order;
 * a call is created by whichever event arrives first and filled in by the rest.
 */
export function updateToolCalls(calls: ToolCallState[], event: ToolEvent): ToolCallState[] {
  const index = calls.findIndex(call => call.id === event.toolCallId);
  const current: ToolCallState = index >= 0 ? calls[index] : {
    id: event.toolCallId, name: 'tool', title: 'Tool call', source: '',
    startedAt: event.timestamp, args: '', ended: false,
  };
  let next: ToolCallState;
  switch (event.type) {
    case 'TOOL_CALL_START':
      next = { ...current, name: event.toolCallName, title: event.metadata.title,
        source: event.metadata.source, startedAt: event.timestamp };
      break;
    case 'TOOL_CALL_ARGS':
      next = { ...current, args: current.args + event.delta };
      break;
    case 'TOOL_CALL_END':
      next = { ...current, ended: true };
      break;
    case 'TOOL_CALL_RESULT':
      if (current.result) return calls;
      next = { ...current, ended: true, result: { ...event.metadata, content: event.content, at: event.timestamp } };
      break;
  }
  const updated = index >= 0 ? calls.map((call, i) => (i === index ? next : call)) : [...calls, next];
  return updated.sort((a, b) => a.startedAt - b.startedAt);
}

export function recordCallerDecision(calls: ToolCallState[], requestCallId: string, decision: 'approved' | 'rejected'): ToolCallState[] {
  return calls.map(call =>
    call.id === requestCallId && call.result?.approval?.decision === 'requested' && !call.callerDecision
      ? { ...call, callerDecision: decision }
      : call);
}

export type ApprovalStatus = ToolApproval['decision'] | 'superseded';

export function approvalDecisions(calls: ToolCallState[]): Map<string, ApprovalStatus> {
  const decisions = new Map<string, ApprovalStatus>();
  for (const call of calls) {
    const approval = call.result?.approval;
    if (!approval) continue;
    const previous = decisions.get(approval.id);
    if (!previous || previous === 'requested') decisions.set(approval.id, approval.decision);
  }
  for (const call of calls) {
    const approval = call.result?.approval;
    if (call.callerDecision && approval && decisions.get(approval.id) === 'requested') {
      decisions.set(approval.id, call.callerDecision);
    }
  }
  const latest = calls.findLast(call => call.result?.approval?.decision === 'requested')?.result?.approval?.id;
  for (const [id, status] of decisions) {
    if (id !== latest && status === 'requested') decisions.set(id, 'superseded');
  }
  return decisions;
}
