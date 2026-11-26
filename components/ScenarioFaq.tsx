'use client';

import { ChevronDown } from 'lucide-react';
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const questions = [
  {
    question: 'How long does a session last?',
    answer: 'Each session ends automatically after 10 minutes; choose Start again to continue.',
  },
  {
    question: 'How do I start a conversation?',
    answer: 'Choose Start voice shopping and allow microphone access when your browser asks. Speak in English and tell the assistant what you need. You can mute the microphone or end the conversation with the voice controls.',
  },
  {
    question: 'What should I say?',
    answer: 'Describe what you want. Delivery defaults to the United States. Tell the assistant if you want a different destination or have a budget. For example: “Find trail running shoes for delivery to the UK under 150 British pounds.” A budget is optional. You can change your requirements during the conversation.',
  },
  {
    question: 'Which products and markets does this demo cover?',
    answer: 'You can ask about different product categories from Shopify merchants. You can change the delivery country or ask for a specific currency at any time. Prices use the actual currency returned by Shopify. A budget without a specified currency uses the delivery country’s usual currency.',
  },
  {
    question: 'Why does the assistant sometimes pause?',
    answer: 'Live product checks can take a moment. A short acknowledgement can play while the assistant waits. Let it finish, then refine your request. If it reports a lookup problem, ask it to try again.',
  },
  {
    question: 'Can I place an order or pay here?',
    answer: 'Ask for the product and merchant names, then visit the merchant’s website to buy. This demo does not create orders or collect payment. The merchant confirms final pricing, availability and delivery.',
  },
  {
    question: 'What if my microphone does not work?',
    answer: 'Check that microphone access is allowed for this page and that the correct input device is selected in your browser or system settings. Make sure the microphone is not muted, then try Start voice shopping again.',
  },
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
