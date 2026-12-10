# Doc Chat

[![CI](https://github.com/Null0verride/llm-doc-chat/actions/workflows/ci.yml/badge.svg)](https://github.com/Null0verride/llm-doc-chat/actions/workflows/ci.yml)

Streaming LLM chat and document Q&A, built with React 19 and TypeScript. It runs with no API key: the default model is a deterministic mock in the browser. Switch to Claude through a small local server when you want real answers.

**[Try the live demo](https://null0verride.github.io/llm-doc-chat/)** (mock model, so nothing you add leaves your browser).

![Doc Chat answering questions about an uploaded handbook](docs/screenshot.png)

## What it does

- **Streaming responses** with Stop, Retry, partial answers kept on failure, and cancellation all the way to the model API.
- **Long conversations**: the message list is virtualized, follows new text while you're at the bottom, and stays put once you scroll up. Try **Load 2,000 messages**.
- **Document Q&A**: upload `.txt` or `.md` files (or paste text). They are split into passages, ranked against each question with BM25, and the passages used are shown under the answer.
- **Swappable model provider**: the UI only knows one small interface.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5180. With the mock model, a question containing `long answer` streams a long reply (for trying Stop and scrolling), and one containing `/error` fails once (for trying Retry).

### Using Claude

Copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` (or sign in with `ant auth login`), restart `npm run dev`, and pick **Claude (local server)** in the model menu. Requests are billed to your account.

## How it fits together

```
web/src/providers/   ChatProvider interface, mock model, server (SSE) client
web/src/hooks/       useChat: streaming state, stop and retry
web/src/components/  virtualized message list, composer, document panel
web/src/lib/         chunking and retrieval, history trimming, SSE parsing
server/              Node HTTP server that holds the key and streams from Claude
shared/protocol.ts   request and event types used by both sides
```

A provider is anything that turns a request into a stream of text:

```ts
interface ChatProvider {
  id: string;
  label: string;
  stream(request: ChatRequest, signal: AbortSignal): AsyncIterable<string>;
}
```

Add one to `web/src/providers/index.ts` and it shows up in the menu. On the server side, `Model` in `server/app.ts` is the same idea for putting a different vendor behind the API.

## Decisions worth knowing

- **The key never reaches the browser.** The server listens on loopback only, checks the `Host` header, accepts only JSON, and validates and size-limits every request.
- **Model output is untrusted.** Raw HTML isn't rendered, and neither are images, so text injected through a document can't leak data through an image URL.
- **Rendering stays cheap while streaming.** Tokens are applied at most once per frame, and finished messages are memoized so their markdown isn't parsed again.
- **Requests don't grow forever.** Only recent turns are sent to the model.

## Limits

- No PDF or Word support, and retrieval is keyword-based (no embeddings).
- Conversations and documents live in memory and are gone on reload.
- The server is for local use. Hosting it would need authentication and rate limits.

## Tests

```bash
npm test            # server and library (node:test)
npm run test:ui     # components (Vitest + React Testing Library)
npx playwright install chromium
npm run test:e2e    # browser tests (Playwright)
npm run check       # types, lint, formatting and all of the above
```

No test calls a real model. The Playwright suite runs the real server with a scripted model behind it, and the Claude adapter is tested through the official SDK against a fake HTTP transport.
