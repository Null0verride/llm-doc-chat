import { useState } from 'react';
import { Composer } from './components/Composer.tsx';
import { DocumentPanel } from './components/DocumentPanel.tsx';
import { MessageList } from './components/MessageList.tsx';
import { useChat } from './hooks/useChat.ts';
import { chunk, type Doc } from './lib/retrieve.ts';
import { sampleConversation } from './lib/sample.ts';
import { isDemo, providers as defaultProviders } from './providers/index.ts';
import type { ChatProvider } from './providers/types.ts';

export function App({ providers = defaultProviders }: { providers?: ChatProvider[] }) {
  const [providerId, setProviderId] = useState(providers[0]!.id);
  const [docs, setDocs] = useState<Doc[]>([]);
  const provider = providers.find((p) => p.id === providerId) ?? providers[0]!;
  const { messages, streaming, send, retry, stop, reset } = useChat(provider, docs);

  const last = messages.at(-1);
  const announcement = streaming ? 'Answering…' : last?.role === 'assistant' ? `Answer ${last.status}.` : '';

  return (
    <div className="app">
      <header>
        <h1>Doc Chat</h1>
        {isDemo && (
          <p className="demo">
            Demo with a mock model.{' '}
            <a href="https://github.com/Null0verride/llm-doc-chat#using-claude">Run it locally to use Claude.</a>
          </p>
        )}
        <label>
          Model{' '}
          <select value={providerId} onChange={(e) => setProviderId(e.target.value)} disabled={streaming}>
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => reset(sampleConversation(2000))}>
          Load 2,000 messages
        </button>
        <button type="button" onClick={() => reset()} disabled={messages.length === 0}>
          Clear chat
        </button>
      </header>
      <DocumentPanel
        docs={docs}
        onAdd={(name, text) => setDocs((all) => [...all, { id: crypto.randomUUID(), name, chunks: chunk(text) }])}
        onRemove={(id) => setDocs((all) => all.filter((d) => d.id !== id))}
      />
      <main>
        <MessageList messages={messages} onRetry={retry} />
        <p role="status" className="visually-hidden">
          {announcement}
        </p>
        <Composer streaming={streaming} onSend={send} onStop={stop} />
      </main>
    </div>
  );
}
