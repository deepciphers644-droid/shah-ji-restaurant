import type { FAQItem } from '../types';

// Sample placeholder FAQs. Replace with client-approved policies and answers.
export const sampleFaqs: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'Ordering (Demo)',
    question: 'Is this a live ordering system?',
    answer:
      'No. This storefront is a frontend preview for Sha G. Orders placed here are demo orders only and are not sent to a kitchen or payment processor.',
  },
  {
    id: 'faq-2',
    category: 'Delivery Coverage',
    question: 'Which areas in Lahore are covered?',
    answer:
      'Displayed zones are sample coverage areas (demo) for Lahore. Exact delivery zones, fees, and timings will be confirmed by the Sha G team.',
  },
  {
    id: 'faq-3',
    category: 'Payments',
    question: 'What payment methods will be accepted?',
    answer:
      'Payment options shown at checkout are placeholders to be confirmed with the client.',
  },
  {
    id: 'faq-4',
    category: 'Contact & Hours',
    question: 'What are the restaurant opening hours and phone number?',
    answer:
      'Opening hours, phone number, and WhatsApp details are placeholders marked "to be provided" until final client confirmation.',
  },
];
