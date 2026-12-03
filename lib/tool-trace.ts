import { randomUUID } from 'node:crypto';
import { publishShoppingEvent } from './shopping-tool-delivery';
import { truncateToolContent, type ToolApproval, type ToolCallMetadata } from './tool-events';

export type TracedOutcome = {
  /** JSON body returned to the Agent's HTTP tool call. */
  body: Record<string, unknown>;
  status: 'complete' | 'error';
  summary: string;
  approval?: ToolApproval;
};

/**
 * Run one tool call and publish its AG-UI tool events to the conversation channel.
 * Start, arguments and end are published while the tool runs; the result follows them.
 * Publishing is best effort: a failed publish never changes the reply to the Agent.
 */
export async function traceToolCall(
  channel: string,
  call: ToolCallMetadata & { name: string; args: Record<string, unknown> },
  run: () => Promise<TracedOutcome>,
): Promise<TracedOutcome> {
  const toolCallId = randomUUID();
  const startedAt = Date.now();
  const announced = (async () => {
    await publishShoppingEvent(channel, {
      type: 'TOOL_CALL_START', toolCallId, toolCallName: call.name, timestamp: startedAt,
      metadata: { source: call.source, title: call.title },
    });
    await publishShoppingEvent(channel, {
      type: 'TOOL_CALL_ARGS', toolCallId, delta: truncateToolContent(JSON.stringify(call.args, null, 2)), timestamp: startedAt,
    });
    await publishShoppingEvent(channel, { type: 'TOOL_CALL_END', toolCallId, timestamp: startedAt });
  })();

  let outcome: TracedOutcome;
  try {
    outcome = await run();
  } catch (error) {
    console.error('Tool call failed:', call.name, error instanceof Error ? error.name : 'unknown error');
    outcome = { body: { error: 'The tool could not complete. Try again.' }, status: 'error', summary: 'The tool could not complete.' };
  }

  await announced;
  const finishedAt = Date.now();
  await publishShoppingEvent(channel, {
    type: 'TOOL_CALL_RESULT', messageId: randomUUID(), toolCallId, role: 'tool', timestamp: finishedAt,
    content: truncateToolContent(JSON.stringify(outcome.body, null, 2)),
    metadata: {
      status: outcome.status, summary: outcome.summary, durationMs: finishedAt - startedAt,
      ...(outcome.approval ? { approval: outcome.approval } : {}),
    },
  });
  return outcome;
}
