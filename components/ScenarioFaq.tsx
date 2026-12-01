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
    answer: 'Choose Start simulated call and allow microphone access when your browser asks. The assistant opens the simulated sales call. Reply in English as the customer. You can mute the microphone or end the conversation with the voice controls.',
  },
  {
    question: 'What should I say?',
    answer: 'Ask about office or contact center headsets. For example, “We need 20 wired headsets for our support team next month. What can we get for under $100 each?” Delivery defaults to the United States. You can specify a different destination.',
  },
  {
    question: 'Which products and markets does this demo cover?',
    answer: 'The call covers office and contact center headsets from Shopify merchants. You can change the delivery country or ask for a specific currency at any time. Prices use the actual currency returned by Shopify. A budget without a specified currency uses the delivery country’s usual currency.',
  },
  {
    question: 'Why does the assistant sometimes pause?',
    answer: 'Live product checks can take a moment. A short acknowledgement can play while the assistant waits. Let it finish, then refine your request. If it reports a lookup problem, ask it to try again.',
  },
  {
    question: 'What happens when I agree to a sales follow-up?',
    answer: 'The assistant summarizes your requirements and closes the simulated call with a sales handoff. This demo simulates that handoff without contacting a sales team.',
  },
  {
    question: 'Can I place an order or pay here?',
    answer: 'Ask for the product and merchant names, then visit the merchant’s website to buy. This demo does not create orders or collect payment. The merchant confirms final pricing, availability and delivery.',
  },
  {
    question: 'What if my microphone does not work?',
    answer: 'Check that microphone access is allowed for this page and that the correct input device is selected in your browser or system settings. Make sure the microphone is not muted, then try Start simulated call again.',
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
