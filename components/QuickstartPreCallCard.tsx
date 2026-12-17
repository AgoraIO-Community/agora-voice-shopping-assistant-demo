'use client';

import { useState } from 'react';
import { ArrowRight, Loader2, Mic } from 'lucide-react';
import { Button } from './ui/button';
import { UseCaseRequestLink } from './DemoFeedback';
import type { ScenarioPresentation } from '@/lib/presentation';

const suggestions = [
  'Which headphones are best for calls?',
  'Can you find a travel gift under $100?',
  'Show me two options for my desk.',
];

export function QuickstartPreCallCard({ scenario, loading, disabled, error, onStart, onRequestUseCase }: {
  scenario: ScenarioPresentation;
  loading: boolean;
  disabled: boolean;
  error: string | null;
  onStart: () => void;
  onRequestUseCase: () => void;
}) {
  const [index, setIndex] = useState(0);
  return (
    <section className="nl-intro" aria-labelledby="shopping-title">
      <div className="nl-invite">
        <div className="nl-wave" aria-hidden="true" />
        <h2 id="shopping-title">{scenario.name}</h2>
        <p>{scenario.summary}</p>
        <Button size="lg" className="nl-talk" disabled={disabled || loading} aria-busy={loading} onClick={onStart}>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : <Mic aria-hidden />}
          {loading ? 'Connecting…' : error ? 'Try again' : scenario.startLabel}
        </Button>
        {error && <p role="alert">{error}</p>}
        <div className="nl-suggestion">
          <span>Try asking</span>
          <div>
            <q aria-live="polite">{suggestions[index]}</q>
            <button aria-label="Next example" onClick={() => setIndex((index + 1) % suggestions.length)}>
              <ArrowRight size={16} aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <UseCaseRequestLink onOpen={onRequestUseCase} />
    </section>
  );
}
