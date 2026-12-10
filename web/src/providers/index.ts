import { createMockProvider } from './mock.ts';
import { serverProvider } from './server.ts';
import type { ChatProvider } from './types.ts';

/** The first entry is the default. */
export const providers: ChatProvider[] = [createMockProvider(), serverProvider];
