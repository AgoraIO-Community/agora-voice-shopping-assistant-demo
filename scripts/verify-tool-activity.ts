import assert from 'node:assert/strict';
import { signShoppingTicket } from '../lib/shopping-tool-delivery';
import { approvalDecisions, isToolEvent, recordCallerDecision, updateToolCalls, type ToolCallState, type ToolEvent } from '../lib/tool-events';
import { groupToolRuns, toolRunStatus, toolRunSummary } from '../lib/tool-runs';

const secret = 'fedcba9876543210fedcba9876543210';
process.env.NEXT_PUBLIC_AGORA_APP_ID = '0123456789abcdef0123456789abcdef';
process.env.NEXT_AGORA_APP_CERTIFICATE = secret;
process.env.SHOPPING_DECISIONS_DB_PATH = ':memory:';

async function main() {
  const { POST: crm } = await import('../app/api/crm/route');
  const events: ToolEvent[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/rtm\/v2\/publish\/.+\/channel\/crm-test$/);
    const event: unknown = JSON.parse(String(init?.body));
    assert.ok(isToolEvent(event), 'The CRM tools publish only AG-UI tool events.');
    events.push(event);
    return Response.json({ error: false, errorCode: 200 });
  };
  let requestedId = '';
  const ticket = signShoppingTicket('session', { channel: 'crm-test', id: 'crm-session' }, secret);
  const call = async (body: unknown, key = ticket) => {
    const response = await crm(new Request('http://localhost/api/crm', {
      method: 'POST', body: JSON.stringify(body), headers: { Authorization: 'Bearer ' + key },
    }));
    return { status: response.status, body: await response.json() };
  };
  const resultOf = (index: number) => {
    const result = events.filter(event => event.type === 'TOOL_CALL_RESULT')[index];
    assert.ok(result?.type === 'TOOL_CALL_RESULT');
    return result;
  };

  try {
    assert.equal((await call({ action: 'account' }, 'invalid')).status, 401);
    assert.equal(events.length, 0, 'Rejected requests publish nothing.');

    const account = await call({ action: 'account', tool: 'LookupProspectAccount' });
    assert.deepEqual(account.body, { suggestedQuestion: 'Is background noise an issue on your team’s calls?' });
    const start = events[0];
    assert.ok(start.type === 'TOOL_CALL_START' && start.toolCallName === 'LookupProspectAccount');
    assert.equal(start.metadata.source, 'lib/crm.ts');

    const prepare = { action: 'follow_up', decision: 'prepare', requirements: 'Wireless noise-cancelling headsets for a support floor', shortlist: 'EKSA H1 Pro', seats: '40', budget: 'USD 200 each', timing: 'January', followUpRef: '' };
    const prepared = await call(prepare);
    assert.equal(prepared.body.status, 'needs_confirmation');
    // The LLM must copy followUpRef exactly, so it stays short: an 8-hex id and a session-bound signature.
    assert.match(prepared.body.followUpRef, /^FU-[a-f0-9]{8}-[\w-]{10}$/);
    const requested = resultOf(1).metadata.approval;
    assert.ok(requested && requested.decision === 'requested');
    requestedId = requested.id;
    assert.match(requested.description, /^40 headsets · Wireless/);
    assert.match(requested.description, /Budget: USD 200 each/);
    assert.equal(requested.consequence, 'This is a simulated follow-up.');
    const args = events.find(event => event.type === 'TOOL_CALL_ARGS' && event.toolCallId === resultOf(1).toolCallId);
    assert.ok(args?.type === 'TOOL_CALL_ARGS' && !JSON.parse(args.delta).action, 'Displayed arguments omit routing fields.');

    const missingRef = await call({ ...prepare, decision: 'approve' });
    assert.match(missingRef.body.error, /followUpRef/);
    const otherSession = signShoppingTicket('session', { channel: 'crm-test', id: 'other-session' }, secret);
    const foreign = await call({ ...prepare, decision: 'approve', followUpRef: prepared.body.followUpRef }, otherSession);
    assert.match(foreign.body.error, /not valid in this call/, 'A follow-up cannot be approved from another session.');

    const approved = await call({ action: 'follow_up', decision: 'approve', requirements: '', shortlist: '', seats: 0, budget: '', timing: '', followUpRef: prepared.body.followUpRef });
    assert.equal(approved.body.status, 'created');
    assert.match(approved.body.leadId, /^NL-\d{6}$/);
    const approvedResult = resultOf(4);
    assert.equal(approvedResult.metadata.approval?.id, requested.id, 'The confirmation resolves the original approval.');
    assert.equal(approvedResult.metadata.approval?.decision, 'approved');

    const second = await call(prepare);
    const declined = await call({ ...prepare, decision: 'decline', followUpRef: second.body.followUpRef });
    assert.equal(declined.body.status, 'declined');
    assert.equal(resultOf(6).metadata.approval?.decision, 'rejected');
    assert.ok(requested.decisionTicket);
    const button = await call({ decision: 'approve', followUpRef: second.body.followUpRef }, requested.decisionTicket);
    assert.equal(button.body.leadId, approved.body.leadId, 'A retry and an unrelated input ref both resolve only the signed request.');
    assert.equal((await call({ decision: 'prepare' }, requested.decisionTicket)).status, 400);
    assert.equal((await call({ decision: 'decline' }, resultOf(5).metadata.approval!.decisionTicket!)).body.status, 'declined');
    assert.equal((await call({ decision: 'decline' }, requested.decisionTicket)).status, 409);
    assert.equal((await call({ ...prepare, decision: 'approve', followUpRef: second.body.followUpRef })).body.code, 'approval_conflict');
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Fold events into calls, then group calls into transcript runs.
  let calls: ToolCallState[] = [];
  for (const event of [...events].reverse()) calls = updateToolCalls(calls, event);
  assert.equal(calls.length, 11, 'Out-of-order events still produce one call per toolCallId.');
  assert.ok(calls.every(call => call.name !== 'tool' && call.result && call.ended), 'Every call is complete after all events arrive.');
  assert.deepEqual(calls.map(call => call.startedAt), [...calls].map(call => call.startedAt).sort((a, b) => a - b));

  const decisions = approvalDecisions(calls);
  assert.deepEqual([...decisions.values()].sort(), ['approved', 'rejected'], 'A later decision replaces each earlier request.');

  // Fixed timestamps keep the grouping deterministic; real calls can share a millisecond.
  const timed = calls.map((call, index) => ({ ...call, startedAt: 10_000 + index * 100 }));
  const messages = [{ id: 'agent-greeting', createdAt: 5_000 }, { id: 'user-1', createdAt: 9_000 }, { id: 'user-2', createdAt: 10_200 }];
  const runs = groupToolRuns(timed, messages);
  assert.deepEqual(runs.map(run => run.afterMessageId), ['user-1', 'user-2']);
  assert.deepEqual(runs.map(run => run.calls.length), [2, 9]);
  assert.equal(toolRunStatus(runs[1].calls, decisions), 'failed');
  assert.match(toolRunSummary(runs[0].calls), /^2 tool calls · \d+(\.\d)? m?s$/);

  const accountCall = calls.find(call => call.name === 'LookupProspectAccount');
  const prepareCall = calls.find(call => call.result?.approval?.id === requestedId);
  assert.ok(accountCall && prepareCall);
  const pending = [accountCall, prepareCall];
  assert.equal(toolRunStatus(pending, approvalDecisions(pending)), 'waiting', 'An unanswered approval waits for the caller.');
  // A button decline may be followed only by a spoken goodbye. The original CRM trace stays intact.
  const locallyDeclined = recordCallerDecision(pending, prepareCall.id, 'rejected');
  assert.equal(locallyDeclined[1].result?.approval?.decision, 'requested');
  assert.equal(approvalDecisions(locallyDeclined).get(requestedId), 'rejected');
  assert.equal(toolRunStatus(locallyDeclined, approvalDecisions(locallyDeclined)), 'succeeded');
  assert.deepEqual(recordCallerDecision(locallyDeclined, prepareCall.id, 'rejected'), locallyDeclined);
  assert.deepEqual(recordCallerDecision(pending, 'previous-session-request', 'rejected'), pending);
  const otherRequest = calls.find(call => call.result?.approval?.decision === 'requested' && call.id !== prepareCall.id);
  assert.ok(otherRequest?.result?.approval);
  assert.equal(approvalDecisions([...locallyDeclined, otherRequest]).get(otherRequest.result.approval.id), 'requested');
  const newer = { ...otherRequest, startedAt: prepareCall.startedAt + 1 };
  const updatedDrafts = approvalDecisions([prepareCall, newer]);
  assert.equal(updatedDrafts.get(requestedId), 'superseded');
  assert.equal(updatedDrafts.get(otherRequest.result.approval.id), 'requested');
  const approvedCall = calls.find(call => call.result?.approval?.decision === 'approved');
  assert.ok(approvedCall);
  assert.equal(approvalDecisions([...locallyDeclined, approvedCall]).get(requestedId), 'approved');
  assert.equal(toolRunStatus([{ ...calls[0], result: undefined }], decisions), 'running');
  assert.equal(groupToolRuns(calls, [])[0].afterMessageId, undefined, 'Without messages a run follows the transcript.');

  console.log('Tool activity checks passed: AG-UI events, CRM approval flow and transcript runs.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
