import { recordDecision } from '@/lib/follow-up-decisions';
import { CRM_SOURCE, handleFollowUp, lookupProspectAccount, parseFollowUpRequest } from '@/lib/crm';
import { formatCatalogPrice } from '@/lib/shopify-market';
import { readSearchRef, readShoppingTicket, signShoppingTicket } from '@/lib/shopping-tool-delivery';
import { traceToolCall, type TracedOutcome } from '@/lib/tool-trace';

// CRM tools for the Northline Headsets sales team. See lib/crm.ts.

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const secret = process.env.NEXT_AGORA_APP_CERTIFICATE;
  const ticket = request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
  if (!secret || !ticket) return reply({ error: 'Invalid CRM tool session.' }, 401);
  type Session = { channel: string; id: string };
  const sessionTicket = readShoppingTicket<Session>(ticket, 'session', secret);
  const decisionTicket = sessionTicket ? null : readShoppingTicket<Session & { followUpRef: string }>(ticket, 'decision', secret);
  const session = sessionTicket ?? decisionTicket;
  if (!session) return reply({ error: 'Invalid CRM tool session.' }, 401);

  let input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') return reply({ error: 'Invalid CRM tool request.' }, 400);
  if (decisionTicket) {
    if (input.decision !== 'approve' && input.decision !== 'decline') return reply({ error: 'Choose approve or decline.' }, 400);
    input = { action: 'follow_up', decision: input.decision, followUpRef: decisionTicket.followUpRef };
  }
  const { action: _action, tool: _tool, ...args } = input as Record<string, unknown>;
  if (typeof args.followUpRef === 'string' && args.followUpRef) args.followUpRef = args.followUpRef.slice(0, 12) + '…';

  if (input.action === 'account') {
    const outcome = await traceToolCall(session.channel, {
      name: 'LookupProspectAccount', title: 'Look up the prospect in the CRM', source: CRM_SOURCE, args,
    }, async () => ({
      body: lookupProspectAccount(), status: 'complete',
      summary: 'Prospect context loaded',
    }));
    return reply(outcome.body);
  }

  if (input.action === 'follow_up') {
    const outcome = await traceToolCall(session.channel, {
      name: 'CreateSalesFollowUp', title: 'Create a sales follow-up in the CRM', source: CRM_SOURCE, args,
    }, async (): Promise<TracedOutcome> => {
      const parsed = parseFollowUpRequest(input);
      if (typeof parsed === 'string') return { body: { error: parsed }, status: 'error', summary: parsed };
      if (parsed.decision === 'prepare' && typeof input.searchRef === 'string' && input.searchRef.trim()) {
        const search = readSearchRef(input.searchRef, session.id, secret);
        if (!search) {
          const error = 'Copy the exact searchRef returned for the offers in this call.';
          return { body: { error }, status: 'error', summary: error };
        }
        if (!parsed.budget && input.budgetScope !== 'cleared' && input.budgetScope !== 'team' && search.maxPrice && search.market.currency) {
          parsed.budget = formatCatalogPrice({ amount: search.maxPrice, currency: search.market.currency });
          parsed.budgetScope = 'per_headset';
        }
      }
      const result = handleFollowUp(parsed, session.id, secret);
      if ('error' in result) return { body: { error: result.error }, status: 'error', summary: result.error };
      if (parsed.decision !== 'prepare') {
        const accepted = await recordDecision(session.id, result.approval.id, parsed.decision);
        if (!accepted) {
          const error = 'This follow-up already has a different final decision. Prepare a new follow-up to change it.';
          return { body: { error, code: 'approval_conflict' }, status: 'error', summary: error };
        }
      }
      if (result.approval.decision === 'requested') {
        result.approval.decisionTicket = signShoppingTicket('decision', {
          ...session, followUpRef: result.body.followUpRef,
        }, secret);
      }
      return { body: result.body, status: 'complete', summary: result.summary, approval: result.approval };
    });
    return reply(outcome.body, outcome.body.code === 'approval_conflict' ? 409 : 200);
  }

  return reply({ error: 'Unknown CRM tool action.' }, 400);
}
