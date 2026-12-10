import { useState, type KeyboardEvent, type SubmitEvent } from 'react';

interface Props {
  streaming: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

export function Composer({ streaming, onSend, onStop }: Props) {
  const [draft, setDraft] = useState('');

  function submit(event?: SubmitEvent) {
    event?.preventDefault();
    if (streaming || !draft.trim()) return;
    onSend(draft);
    setDraft('');
  }

  function onKeyDown(event: KeyboardEvent) {
    // Shift+Enter adds a line; Enter during IME composition picks a candidate, so it mustn't send.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form className="composer" onSubmit={submit}>
      <textarea
        aria-label="Message"
        placeholder="Ask something…"
        rows={2}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {streaming ? (
        // The key keeps React from turning this button into the submit button mid-click.
        <button key="stop" type="button" onClick={onStop}>
          Stop
        </button>
      ) : (
        <button key="send" type="submit" disabled={!draft.trim()}>
          Send
        </button>
      )}
    </form>
  );
}
