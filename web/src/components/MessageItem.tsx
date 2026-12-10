import { memo } from 'react';
import Markdown from 'react-markdown';
import type { Message } from '../hooks/useChat.ts';

interface Props {
  message: Message;
  canRetry: boolean;
  onRetry: () => void;
}

// Memoized so that streaming into one message doesn't re-parse the markdown of every other one.
export const MessageItem = memo(function MessageItem({ message, canRetry, onRetry }: Props) {
  const { role, content, status, error, sources } = message;
  return (
    <article className={`message ${role}`} aria-label={role === 'user' ? 'You' : 'Assistant'}>
      {role === 'user' ? (
        <p className="plain">{content}</p>
      ) : (
        // Images are dropped: text injected into a document could otherwise make the model
        // emit an image URL that sends data to another server as soon as it renders.
        <Markdown
          disallowedElements={['img']}
          components={{
            a: ({ node: _node, children, ...props }) => (
              <a {...props} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
          }}
        >
          {content}
        </Markdown>
      )}
      {status === 'streaming' && <span className="cursor" aria-hidden="true" />}
      {status === 'stopped' && <p className="note">Stopped.</p>}
      {status === 'error' && (
        <p className="note error" role="alert">
          {error}
        </p>
      )}
      {canRetry && (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      )}
      {sources && sources.length > 0 && status !== 'streaming' && (
        <details className="sources">
          <summary>Passages sent to the model ({sources.length})</summary>
          <ol>
            {sources.map((source) => (
              <li key={source.id}>
                <strong>{source.docName}</strong>
                <p className="plain">{source.text}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
});
