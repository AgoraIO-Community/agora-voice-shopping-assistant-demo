// Recipe feedback. Two questions: how the call went (good, okay or poor), and what the developer wants to build.
// Answers go to PostHog as one `scenario_demo_feedback` event, using the capture endpoint,
// project token and shared properties of the deployed demo analytics.

export const RATING_OPTIONS = [
  { value: 'good', label: 'Good' },
  { value: 'okay', label: 'Okay' },
  { value: 'poor', label: 'Poor' },
] as const;

export type Rating = typeof RATING_OPTIONS[number]['value'];
/** Where the form opened. `pre_call` is the "Don't see your use case?" entry. */
export type FeedbackPlacement = 'pre_call' | 'post_call' | 'header';

export type FeedbackAnswers = {
  rating?: Rating;
  wantToBuild: string;
  email: string;
};

export const WANT_LIMIT = 1000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns an error message for the first invalid answer, or null when the answers can be sent. */
export function validateFeedback(answers: FeedbackAnswers): string | null {
  if (!answers.rating && !answers.wantToBuild.trim()) return 'Answer at least one question before sending.';
  if (answers.wantToBuild.length > WANT_LIMIT) return 'Keep your answer under ' + WANT_LIMIT + ' characters.';
  const email = answers.email.trim();
  if (email && (email.length > 254 || !emailPattern.test(email))) return 'Enter a valid email address, or leave it empty.';
  return null;
}

export function feedbackProperties(answers: FeedbackAnswers, context: {
  placement: FeedbackPlacement;
  hadSession: boolean;
  contentSlug: string;
  environment: 'production' | 'development';
  feedbackId: string;
}) {
  const email = answers.email.trim();
  return {
    feedback_id: context.feedbackId,
    placement: context.placement,
    had_session: context.hadSession,
    rating: answers.rating ?? null,
    want_to_build: answers.wantToBuild.trim() || null,
    ...(email ? { contact_email: email } : {}),
    app: 'recipes_demo',
    environment: context.environment,
    topic_slug: 'top-10',
    content_slug: context.contentSlug,
    $process_person_profile: false,
    $geoip_disable: true,
    $ip: '0.0.0.0',
  };
}

const captureUrl = 'https://us.i.posthog.com/i/v0/e/';
const fallbackSlug = 'agora-voice-shopping-assistant-demo';

/** Sends the answers. Resolves false when analytics is not configured or the request fails. */
export async function sendFeedback(answers: FeedbackAnswers, placement: FeedbackPlacement, hadSession: boolean): Promise<boolean> {
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  if (!token) return false;
  const origin = process.env.NEXT_PUBLIC_DEMO_ANALYTICS_ORIGIN;
  const feedbackId = crypto.randomUUID();
  const properties = feedbackProperties(answers, {
    placement,
    hadSession,
    contentSlug: process.env.NEXT_PUBLIC_DEMO_ANALYTICS_CONTENT_SLUG || fallbackSlug,
    environment: origin && location.origin === origin ? 'production' : 'development',
    feedbackId,
  });
  try {
    const response = await fetch(captureUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      keepalive: true,
      body: JSON.stringify({ event: 'scenario_demo_feedback', api_key: token, distinct_id: feedbackId, properties }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
