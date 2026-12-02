import assert from 'node:assert/strict';
import { feedbackProperties, validateFeedback, type FeedbackAnswers } from '../lib/demo-feedback';

const empty: FeedbackAnswers = { wantToBuild: '', email: '' };
assert.match(validateFeedback(empty) ?? '', /at least one question/, 'An empty form cannot be sent.');
assert.match(validateFeedback({ ...empty, wantToBuild: '   ' }) ?? '', /at least one question/, 'Whitespace is not an answer.');
assert.equal(validateFeedback({ ...empty, rating: 'poor' }), null);
assert.equal(validateFeedback({ ...empty, wantToBuild: 'A phone agent for clinic bookings' }), null, 'The use-case request needs only the second question.');
assert.match(validateFeedback({ ...empty, rating: 'good', email: 'not-an-email' }) ?? '', /valid email/);
assert.match(validateFeedback({ ...empty, wantToBuild: 'x'.repeat(1001) }) ?? '', /under 1000/);

const context = { placement: 'pre_call' as const, hadSession: false, contentSlug: 'agora-voice-shopping-assistant-demo', environment: 'development' as const, feedbackId: '00000000-0000-4000-8000-000000000000' };
const properties = feedbackProperties({ wantToBuild: '  SIP phone agent  ', email: '' }, context);
// Shared properties match the deployed demo analytics, so feedback joins the same PostHog reports.
assert.equal(properties.app, 'recipes_demo');
assert.equal(properties.topic_slug, 'top-10');
assert.equal(properties.content_slug, 'agora-voice-shopping-assistant-demo');
assert.equal(properties.placement, 'pre_call');
assert.equal(properties.$process_person_profile, false);
assert.equal(properties.want_to_build, 'SIP phone agent');
assert.equal(properties.rating, null);
assert.ok(!('contact_email' in properties), 'No email property is sent unless the visitor typed one.');
assert.equal(feedbackProperties({ rating: 'okay', wantToBuild: '', email: ' dev@example.com ' }, context).contact_email, 'dev@example.com');
assert.equal(feedbackProperties({ rating: 'okay', wantToBuild: ' ', email: '' }, context).want_to_build, null);
console.log('Feedback checks passed: validation and shared analytics properties.');
