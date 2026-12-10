import type { Message } from '../hooks/useChat.ts';

// Invented content for trying the app out.
export const SAMPLE_DOC_NAME = 'trailhead-handbook.md';

export const SAMPLE_DOC = `# Trailhead Gear Rental Handbook

Trailhead is a made-up outdoor gear rental shop used to demonstrate document Q&A.

## Returns
Rented gear is due back by 6 pm on the last day of the rental. Late returns cost 15 dollars per item per day.

## Deposits
A refundable deposit of 50 dollars is taken for every tent. Deposits are returned within three business days after the gear passes inspection.

## Damage
Normal wear is free. A torn tent fly costs 30 dollars to repair, and a lost stake bag costs 8 dollars.

## Cancellations
Cancel at least 48 hours before pickup for a full refund. Later cancellations receive store credit.`;

export function sampleConversation(count: number): Message[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `sample-${i}`,
    role: i % 2 === 0 ? ('user' as const) : ('assistant' as const),
    content:
      i % 2 === 0
        ? `Sample question ${i / 2 + 1}`
        : `Sample answer ${(i + 1) / 2}. ${'More detail follows here. '.repeat((i % 7) + 1)}`,
    status: 'done' as const,
  }));
}
