'use client';

import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';

export function TrySayingPrompt({
  suggestions,
  turnId,
}: {
  suggestions: string[];
  turnId?: string;
}) {
  const [index, setIndex] = useState(0);
  const suggestionKey = useMemo(() => suggestions.join('\u0000'), [suggestions]);

  useEffect(() => {
    setIndex(0);
  }, [suggestionKey, turnId]);

  if (!suggestions.length) return null;
  const suggestion = suggestions[index % suggestions.length];

  return (
    <button
      type="button"
      className="demo-try-saying"
      title={suggestion}
      aria-label={`Show another Try saying prompt. Current suggestion: ${suggestion}`}
      onClick={() => setIndex((current) => (current + 1) % suggestions.length)}
    >
      <span className="demo-try-saying-label">Try saying</span>
      <q>{suggestion}</q>
      <RefreshCw className="demo-try-saying-icon" size={14} aria-hidden="true" />
    </button>
  );
}
