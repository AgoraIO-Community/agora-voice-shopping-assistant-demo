'use client';

import { ChevronDown } from 'lucide-react';
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const questions = [
  { question: 'Do I need a microphone?', answer: 'Browse, choose colors and edit your cart anytime. Choose Talk to Jamie and allow microphone access for an optional ten-minute conversation in English.' },
  { question: 'What can I ask?', answer: 'Try “Compare Drift and Relay for calls” or select a color and ask “Add this one to my cart.” Voice access to the store requires a configured public HTTPS tool origin.' },
  { question: 'Can I buy these products?', answer: 'The cart and checkout are simulated. No payment or order is possible. Your demo cart lasts up to one hour. Restarting a local server without Redis clears its carts.' },
];

export function ScenarioFaq() {
  return (
    <DialogContent className="demo-inspector demo-faq-drawer">
      <DialogHeader className="demo-faq-heading">
        <DialogTitle>Frequently asked questions</DialogTitle>
        <DialogDescription>How to get started, what to ask, and what to expect.</DialogDescription>
      </DialogHeader>
      <div className="demo-faq-list">
        {questions.map(({ question, answer }) => (
          <details className="demo-faq-item" key={question}>
            <summary>
              <span>{question}</span>
              <ChevronDown className="demo-faq-chevron" size={16} aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </DialogContent>
  );
}
