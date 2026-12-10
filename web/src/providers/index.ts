import { createMockProvider } from './mock.ts';
import { serverProvider } from './server.ts';
import type { ChatProvider } from './types.ts';

/** The hosted demo is static files only, so there is no server to hold a key. */
export const isDemo = import.meta.env.VITE_DEMO === 'true';

/** The first entry is the default. */
export const providers: ChatProvider[] = isDemo ? [createMockProvider()] : [createMockProvider(), serverProvider];
