import type { ChatTurn } from '../../../shared/protocol.ts';

/**
 * What gets sent to the model: the most recent turns that fit the budget, so a very long
 * conversation doesn't grow every request without bound. The newest turn is always kept.
 */
export function trimHistory(turns: ChatTurn[], maxTurns = 40, maxChars = 60_000): ChatTurn[] {
  const kept: ChatTurn[] = [];
  let chars = 0;
  for (let i = turns.length - 1; i >= 0 && kept.length < maxTurns; i--) {
    const turn = turns[i];
    if (!turn?.content) continue;
    chars += turn.content.length;
    if (kept.length > 0 && chars > maxChars) break;
    kept.unshift({ role: turn.role, content: turn.content });
  }
  while (kept[0]?.role === 'assistant') kept.shift();
  return kept;
}
