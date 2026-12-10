import { useLayoutEffect, useRef, useState, type UIEvent } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Message } from '../hooks/useChat.ts';
import { MessageItem } from './MessageItem.tsx';

const NEAR_BOTTOM = 40;

/**
 * Only the messages near the viewport are in the DOM. The list follows new text while you're at the
 * bottom and stays put once you scroll up.
 */
export function MessageList({ messages, onRetry }: { messages: Message[]; onRetry: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const lastTop = useRef(0);
  const [away, setAway] = useState(false);

  // This app doesn't use React Compiler, and nothing memoized receives the virtualizer's functions.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => 96,
    getItemKey: (index) => messages[index]?.id ?? index,
    overscan: 6,
    useFlushSync: false,
  });
  const height = virtualizer.getTotalSize();

  // Sending a message always brings you back to the bottom.
  const lastQuestion = messages.at(-2)?.id;
  useLayoutEffect(() => {
    follow.current = true;
    setAway(false);
  }, [lastQuestion]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  }, [height, messages]);

  function onScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const fromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (fromBottom <= NEAR_BOTTOM) follow.current = true;
    else if (el.scrollTop < lastTop.current) follow.current = false;
    lastTop.current = el.scrollTop;
    setAway(!follow.current);
  }

  function jumpToLatest() {
    follow.current = true;
    setAway(false);
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }

  return (
    <div className="list-wrap">
      {/* A scrolling region has to be focusable so that keyboard users can scroll it. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="scroller" ref={scroller} onScroll={onScroll} data-testid="scroller" tabIndex={0}>
        {messages.length === 0 && <p className="empty">Ask a question, or add a document and ask about it.</p>}
        <div role="log" aria-label="Conversation" aria-live="off" className="canvas" style={{ height }}>
          {virtualizer.getVirtualItems().map((item) => {
            const message = messages[item.index];
            if (!message) return null;
            const last = item.index === messages.length - 1;
            return (
              <div
                key={item.key}
                data-index={item.index}
                ref={virtualizer.measureElement}
                className="row"
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <MessageItem
                  message={message}
                  canRetry={last && (message.status === 'error' || message.status === 'stopped')}
                  onRetry={onRetry}
                />
              </div>
            );
          })}
        </div>
      </div>
      {away && (
        <button type="button" className="jump" onClick={jumpToLatest}>
          Jump to latest
        </button>
      )}
    </div>
  );
}
