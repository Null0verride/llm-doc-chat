import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());

// jsdom has no layout. The virtualized list needs a viewport and row heights to decide what to render.
function height(this: HTMLElement) {
  return this.dataset.testid === 'scroller' ? 600 : 80;
}
Object.defineProperties(HTMLElement.prototype, {
  clientHeight: { configurable: true, get: height },
  offsetHeight: { configurable: true, get: height },
  clientWidth: { configurable: true, get: () => 800 },
  offsetWidth: { configurable: true, get: () => 800 },
});
