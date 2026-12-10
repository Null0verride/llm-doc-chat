import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../web/src/App.tsx';
import { createMockProvider } from '../../web/src/providers/mock.ts';
import type { ChatProvider, Providers } from '../../web/src/providers/types.ts';

const mock = createMockProvider({ delayMs: 0 });

function setup(providers: Providers = [mock]) {
  const user = userEvent.setup();
  render(<App providers={providers} />);
  const ask = (text: string) => user.type(screen.getByRole('textbox', { name: 'Message' }), `${text}{Enter}`);
  return { user, ask };
}

describe('chat', () => {
  it('streams an answer to a question', async () => {
    const { ask } = setup();
    await ask('hello there');
    expect(await screen.findByText(/mock model/)).toBeInTheDocument();
    expect(await screen.findByText('Answer done.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('');
  });

  it('keeps the partial answer when stopped, and can retry', async () => {
    let signalled: AbortSignal | undefined;
    const stuck: ChatProvider = {
      id: 'stuck',
      label: 'Stuck',
      async *stream(_request, signal) {
        signalled = signal;
        yield 'partial answer';
        await new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason as Error)));
      },
    };
    const { user, ask } = setup([stuck]);
    await ask('question');
    expect(await screen.findByText('partial answer')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(await screen.findByText('Stopped.')).toBeInTheDocument();
    expect(signalled?.aborted).toBe(true);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a failure and recovers on retry', async () => {
    const { user, ask } = setup([createMockProvider({ delayMs: 0 })]);
    await ask('/error please');
    expect(await screen.findByRole('alert')).toHaveTextContent('failed on purpose');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Answer done.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getAllByRole('article', { name: 'You' })).toHaveLength(1);
  });

  it('renders markdown but never images', async () => {
    const hostile: ChatProvider = {
      id: 'h',
      label: 'H',
      async *stream() {
        yield '**bold** ![x](https://example.com/leak)';
      },
    };
    const { ask } = setup([hostile]);
    await ask('hi');
    expect(await screen.findByText('bold')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('only renders the messages near the viewport', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'Load 2,000 messages' }));
    const rendered = screen.getAllByRole('article').length;
    expect(rendered).toBeGreaterThan(0);
    expect(rendered).toBeLessThan(40);
  });
});

describe('documents', () => {
  it('answers from an uploaded file and shows the passages it used', async () => {
    const { user, ask } = setup();
    const file = new File(['The tent deposit is 50 dollars.'], 'shop.md', { type: 'text/markdown' });
    await user.upload(screen.getByLabelText('Upload .txt or .md'), file);
    expect(await screen.findByText('shop.md')).toBeInTheDocument();
    await ask('What is the tent deposit?');
    expect(await screen.findByText('Passages sent to the model (1)')).toBeInTheDocument();
    expect(screen.getByText(/From your documents/)).toBeInTheDocument();
  });

  it('refuses other file types and removes documents', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<App providers={[mock]} />);
    await user.upload(screen.getByLabelText('Upload .txt or .md'), new File(['x'], 'scan.pdf'));
    expect(await screen.findByRole('alert')).toHaveTextContent('only .txt and .md');
    await user.type(screen.getByRole('textbox', { name: 'Paste text' }), 'Some notes');
    await user.click(screen.getByRole('button', { name: 'Add text' }));
    await user.click(screen.getByRole('button', { name: 'Remove Pasted text' }));
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
  });
});

describe('server provider', () => {
  it('turns a cut-off stream into an error instead of a complete answer', async () => {
    const { serverProvider } = await import('../../web/src/providers/server.ts');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('data: {"type":"delta","text":"half"}\n\n'));
    const { ask } = setup([serverProvider]);
    await ask('hi');
    expect(await screen.findByRole('alert')).toHaveTextContent('closed before the answer finished');
    expect(screen.getByText('half')).toBeInTheDocument();
  });
});
