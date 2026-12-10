import type { Passage } from '../../../shared/protocol.ts';

export interface Doc {
  id: string;
  name: string;
  chunks: string[];
}

const STOP_WORDS = new Set(
  'a an and are as at be by can do does for from how i in is it its my of on or that the their there this to was what when where which who why will with you your'.split(
    ' ',
  ),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => !STOP_WORDS.has(word))
    .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word));
}

/** Splits on blank lines and packs paragraphs up to `size` characters, cutting any that are longer. */
export function chunk(text: string, size = 500): string[] {
  const pieces = text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((paragraph) => {
      const parts: string[] = [];
      let rest = paragraph;
      while (rest.length > size) {
        const space = rest.lastIndexOf(' ', size);
        const cut = space > size / 2 ? space : size;
        parts.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      return rest ? [...parts, rest] : parts;
    });

  const chunks: string[] = [];
  for (const piece of pieces) {
    const last = chunks.at(-1);
    if (last && last.length + piece.length + 2 <= size) chunks[chunks.length - 1] = `${last}\n\n${piece}`;
    else chunks.push(piece);
  }
  return chunks;
}

/**
 * The passages most relevant to the question, ranked with BM25. If nothing matches (for example
 * "summarize this"), returns the opening passages so the model still has something to read.
 */
export function retrieve(question: string, docs: Doc[], limit = 4): Passage[] {
  const all = docs.flatMap((doc) =>
    doc.chunks.map((text, i) => ({ id: `${doc.id}:${i}`, docName: doc.name, text, words: tokenize(text) })),
  );
  if (all.length === 0) return [];

  const average = all.reduce((sum, p) => sum + p.words.length, 0) / all.length;
  const terms = [...new Set(tokenize(question))];
  const idf = new Map(
    terms.map((term) => {
      const matches = all.filter((p) => p.words.includes(term)).length;
      return [term, Math.log(1 + (all.length - matches + 0.5) / (matches + 0.5))];
    }),
  );

  const scored = all.map((p) => {
    let score = 0;
    for (const term of terms) {
      const count = p.words.filter((word) => word === term).length;
      if (count)
        score += ((idf.get(term) ?? 0) * count * 2.2) / (count + 1.2 * (0.25 + (0.75 * p.words.length) / average));
    }
    return { ...p, score };
  });
  const hits = scored.filter((p) => p.score > 0).sort((a, b) => b.score - a.score);
  return (hits.length ? hits : scored).slice(0, limit).map(({ id, docName, text }) => ({ id, docName, text }));
}
