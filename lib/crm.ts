// Northline Headsets CRM tools. Northline is fictional, so the prospect record is fixed sample data.
// Nothing is stored: each reply is computed from the request and a signed reference.
// Replace these functions with your CRM client to connect a real CRM.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ToolApproval } from './tool-events';

export const CRM_SOURCE = 'lib/crm.ts';

/** The fictional prospect this simulated outbound call is placed to. */
const PROSPECT_ACCOUNT = {
  discoveryQuestion: 'Is background noise an issue on your team’s calls?',
} as const;

export function lookupProspectAccount() {
  return {
    suggestedQuestion: PROSPECT_ACCOUNT.discoveryQuestion,
  };
}

export type FollowUpRequest = {
  decision: 'prepare' | 'approve' | 'decline';
  requirements: string;
  shortlist: string;
  seats: number;
  budget: string;
  budgetScope?: 'per_headset' | 'team';
  timing: string;
  followUpRef: string;
};

type FollowUpDraft = Omit<FollowUpRequest, 'decision' | 'followUpRef'> & { id: string; session: string };

const clean = (value: unknown, max = 240) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function parseFollowUpRequest(input: Record<string, unknown>): FollowUpRequest | string {
  const decision = input.decision;
  if (decision !== 'prepare' && decision !== 'approve' && decision !== 'decline') {
    return 'Use decision prepare, approve or decline.';
  }
  const seats = Number(input.seats);
  const request: FollowUpRequest = {
    decision,
    requirements: clean(input.requirements),
    shortlist: clean(input.shortlist),
    seats: Number.isSafeInteger(seats) && seats > 0 && seats <= 100_000 ? seats : 0,
    budget: input.budgetScope === 'cleared' ? '' : clean(input.budget, 80),
    budgetScope: input.budgetScope === 'per_headset' || input.budgetScope === 'team' ? input.budgetScope : undefined,
    timing: clean(input.timing, 80),
    followUpRef: clean(input.followUpRef, 4096),
  };
  if (decision === 'prepare' && !request.requirements) return 'Summarize the caller’s requirements before preparing a follow-up.';
  if (decision !== 'prepare' && !request.followUpRef) return 'Use the followUpRef returned when the follow-up was prepared.';
  return request;
}

function describe(draft: FollowUpDraft) {
  const budgetLabels = { per_headset: 'Budget per headset: ', team: 'Team budget: ' };
  const budgetLabel = draft.budgetScope ? budgetLabels[draft.budgetScope] : 'Budget: ';
  return [
    draft.seats ? draft.seats + ' headsets' : 'Quantity not specified',
    draft.requirements,
    draft.shortlist ? 'Shortlist: ' + draft.shortlist : '',
    draft.budget ? budgetLabel + draft.budget : 'Budget: not specified',
    draft.timing ? 'Timing: ' + draft.timing : '',
  ].filter(Boolean).join(' · ');
}

function approval(draft: FollowUpDraft, decision: ToolApproval['decision']): ToolApproval {
  return {
    id: draft.id,
    decision,
    title: 'Pass these requirements to Northline sales?',
    description: describe(draft),
    consequence: 'This is a simulated follow-up.',
  };
}

/**
 * A short follow-up reference the LLM can copy exactly, such as FU-1a2b3c4d-Ab12Cd34Ef.
 * Long signed tokens were copied incorrectly in real calls, so approval failed.
 * The signature binds the id to the session; approval needs nothing else.
 */
function followUpSignature(id: string, session: string, secret: string) {
  return createHmac('sha256', secret).update(['followup', session, id].join('|')).digest('base64url').slice(0, 10);
}

function signFollowUpRef(id: string, session: string, secret: string) {
  return 'FU-' + id + '-' + followUpSignature(id, session, secret);
}

function readFollowUpRef(ref: string, session: string, secret: string): string | null {
  const match = ref.trim().match(/^FU-([a-f0-9]{8})-([\w-]{10})$/);
  if (!match) return null;
  const expected = Buffer.from(followUpSignature(match[1], session, secret));
  const received = Buffer.from(match[2]);
  return received.length === expected.length && timingSafeEqual(received, expected) ? match[1] : null;
}

function leadId(id: string) {
  return 'NL-' + (parseInt(createHash('sha256').update(id).digest('hex').slice(0, 8), 16) % 900_000 + 100_000);
}

export type FollowUpOutcome =
  | { error: string }
  | { body: Record<string, unknown>; summary: string; approval: ToolApproval };

export function handleFollowUp(request: FollowUpRequest, session: string, secret: string): FollowUpOutcome {
  if (request.decision === 'prepare') {
    const draft: FollowUpDraft = {
      id: randomBytes(4).toString('hex'), session, requirements: request.requirements, shortlist: request.shortlist,
      seats: request.seats, budget: request.budget, budgetScope: request.budgetScope, timing: request.timing,
    };
    return {
      body: {
        status: 'needs_confirmation',
        followUpRef: signFollowUpRef(draft.id, session, secret),
        summary: describe(draft),
        guidance: 'The summary describes the purchase requirements. Ask for permission to pass the summarized requirements to sales for the follow-up the caller wants. If they asked for a quote, sales can provide pricing after the handoff. The page shows Approve and Decline buttons. A typed or spoken yes counts as approval. Wait for the answer.',
      },
      summary: 'Follow-up prepared',
      approval: approval(draft, 'requested'),
    };
  }

  const id = readFollowUpRef(request.followUpRef, session, secret);
  if (!id) {
    return { error: 'That follow-up reference is not valid in this call. Prepare the follow-up again.' };
  }
  // The decision resolves the approval shown on the page; the summary stays on the original request.
  const draft: FollowUpDraft = { id, session, requirements: '', shortlist: '', seats: 0, budget: '', timing: '' };
  if (request.decision === 'decline') {
    return {
      body: { status: 'declined', guidance: 'Acknowledge the decision and close politely without another pitch.' },
      summary: 'Caller declined the follow-up',
      approval: approval(draft, 'rejected'),
    };
  }
  const lead = leadId(draft.id);
  return {
    body: {
      status: 'created',
      leadId: lead,
      assignedTo: 'Northline sales team',
      guidance: 'Confirm the follow-up in one sentence, then close the call.',
    },
    summary: 'Lead ' + lead + ' created',
    approval: approval(draft, 'approved'),
  };
}
