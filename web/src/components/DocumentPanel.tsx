import { useState, type ChangeEvent } from 'react';
import type { Doc } from '../lib/retrieve.ts';
import { SAMPLE_DOC, SAMPLE_DOC_NAME } from '../lib/sample.ts';

const MAX_BYTES = 2_000_000;

interface Props {
  docs: Doc[];
  onAdd: (name: string, text: string) => void;
  onRemove: (id: string) => void;
}

export function DocumentPanel({ docs, onAdd, onRemove }: Props) {
  const [pasted, setPasted] = useState('');
  const [error, setError] = useState('');

  async function onFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const problems: string[] = [];
    for (const file of Array.from(input.files ?? [])) {
      if (!/\.(txt|md|markdown)$/i.test(file.name)) problems.push(`${file.name}: only .txt and .md files work.`);
      else if (file.size > MAX_BYTES) problems.push(`${file.name}: larger than 2 MB.`);
      else {
        const text = await file.text();
        if (text.trim()) onAdd(file.name, text);
        else problems.push(`${file.name}: the file is empty.`);
      }
    }
    setError(problems.join(' '));
    input.value = ''; // lets the same file be picked again after removing it
  }

  return (
    <aside className="documents" aria-label="Documents">
      <h2>Documents</h2>
      <label className="file">
        Upload .txt or .md
        <input type="file" accept=".txt,.md,.markdown" multiple onChange={(e) => void onFiles(e)} />
      </label>
      <textarea
        aria-label="Paste text"
        placeholder="…or paste text here"
        rows={4}
        value={pasted}
        onChange={(e) => setPasted(e.target.value)}
      />
      <button
        type="button"
        disabled={!pasted.trim()}
        onClick={() => {
          onAdd('Pasted text', pasted);
          setPasted('');
        }}
      >
        Add text
      </button>
      <button type="button" onClick={() => onAdd(SAMPLE_DOC_NAME, SAMPLE_DOC)}>
        Load sample document
      </button>
      {error && (
        <p className="note error" role="alert">
          {error}
        </p>
      )}
      <ul>
        {docs.map((doc) => (
          <li key={doc.id}>
            <span>
              {doc.name}{' '}
              <small>
                ({doc.chunks.length} {doc.chunks.length === 1 ? 'passage' : 'passages'})
              </small>
            </span>
            <button type="button" aria-label={`Remove ${doc.name}`} onClick={() => onRemove(doc.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
