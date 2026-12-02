import { CRM_SOURCE, handleFollowUp, lookupProspectAccount, parseFollowUpRequest } from '@/lib/crm';
import { readShoppingTicket } from '@/lib/shopping-tool-delivery';
import { traceToolCall, type TracedOutcome } from '@/lib/tool-trace';

// CRM tools for the Northline Headsets sales team. See lib/crm.ts.

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE;
  const ticket = request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
  const session = secret && ticket && readShoppingTicket<{ channel: string; id: string }>(ticket, 'session', secret);
  if (!session || !secret) return reply({ error: 'Invalid CRM tool session.' }, 401);

  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return reply({ error: 'Invalid CRM tool request.' }, 400);
  const { action: _action, tool: _tool, ...args } = input as Record<string, unknown>;
  if (typeof args.followUpRef === 'string' && args.followUpRef) args.followUpRef = args.followUpRef.slice(0, 12) + '…';

  if (input.action === 'account') {
    const outcome = await traceToolCall(session.channel, {
      name: 'LookupProspectAccount', title: 'Look up the prospect in the CRM', source: CRM_SOURCE, args,
    }, async () => ({
      body: lookupProspectAccount(), status: 'complete',
      summary: 'Harbor Lane Support · 40 seats',
    }));
    return reply(outcome.body);
  }

  if (input.action === 'follow_up') {
    const outcome = await traceToolCall(session.channel, {
      name: 'CreateSalesFollowUp', title: 'Create a sales follow-up in the CRM', source: CRM_SOURCE, args,
    }, async (): Promise<TracedOutcome> => {
      const parsed = parseFollowUpRequest(input);
      if (typeof parsed === 'string') return { body: { error: parsed }, status: 'error', summary: parsed };
      const result = handleFollowUp(parsed, session.id, secret);
      if ('error' in result) return { body: { error: result.error }, status: 'error', summary: result.error };
      return { body: result.body, status: 'complete', summary: result.summary, approval: result.approval };
    });
    return reply(outcome.body);
  }

  return reply({ error: 'Unknown CRM tool action.' }, 400);
}
