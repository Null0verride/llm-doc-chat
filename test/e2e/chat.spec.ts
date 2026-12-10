// Showing that something does *not* change takes a real pause; there is no event to wait for.
/* eslint-disable playwright/no-wait-for-timeout */
import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const composer = (page: Page) => page.getByRole('textbox', { name: 'Message' });

async function ask(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press('Enter');
}

const fromBottom = (page: Page) =>
  page.getByTestId('scroller').evaluate((el) => Math.round(el.scrollHeight - el.scrollTop - el.clientHeight));

test('answers questions about an uploaded document', async ({ page }) => {
  await page.getByLabel('Upload .txt or .md').setInputFiles({
    name: 'policy.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Late returns cost 15 dollars per item per day.'),
  });
  await ask(page, 'What do late returns cost?');
  const answer = page.getByRole('article', { name: 'Assistant' });
  await expect(answer.locator('blockquote')).toContainText('15 dollars');
  await answer.getByText('Passages sent to the model (1)').click();
  await expect(answer.getByText('policy.txt')).toBeVisible();
});

test('streams progressively and can be stopped', async ({ page }) => {
  await ask(page, 'give me a long answer');
  const answer = page.getByRole('article', { name: 'Assistant' });
  await expect(answer).toContainText('Point 2');
  await expect(answer).not.toContainText('Point 80');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(answer).toContainText('Stopped.');
  const length = (await answer.innerText()).length;
  await page.waitForTimeout(300);
  expect(await answer.innerText()).toHaveLength(length);
});

test('follows the stream, but leaves you alone after you scroll up', async ({ page }) => {
  await page.getByRole('button', { name: 'Load 2,000 messages' }).click();
  await expect.poll(() => fromBottom(page)).toBeLessThanOrEqual(1);
  await ask(page, 'give me a long answer');
  await expect(page.getByText('Point 12:')).toBeVisible();
  await expect.poll(() => fromBottom(page)).toBeLessThanOrEqual(40);

  await page.getByTestId('scroller').hover();
  await page.mouse.wheel(0, -1500);
  const jump = page.getByRole('button', { name: 'Jump to latest' });
  await expect(jump).toBeVisible();
  // Check what the reader sees, not scrollTop: the list may adjust that to hold the text still
  // when it measures rows above.
  await page.waitForTimeout(300);
  const reading = page.getByText(/^Sample answer/).first();
  const before = await reading.boundingBox();
  await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible(); // still streaming
  expect(await reading.boundingBox()).toEqual(before);

  await jump.click();
  await expect.poll(() => fromBottom(page)).toBeLessThanOrEqual(40);
  await expect(jump).toBeHidden();
});

test('keeps a long conversation light in the DOM and scrollable to the start', async ({ page }) => {
  await page.getByRole('button', { name: 'Load 2,000 messages' }).click();
  await expect(page.getByText('Sample answer 1000.')).toBeVisible();
  expect(await page.getByRole('article').count()).toBeLessThan(40);
  await page.getByTestId('scroller').evaluate((el) => (el.scrollTop = 0));
  await expect(page.getByText('Sample question 1', { exact: true })).toBeVisible();
});

test('streams from the model server when it is selected', async ({ page }) => {
  await page.getByLabel('Model').selectOption('claude');
  await ask(page, 'ping');
  await expect(page.getByRole('article', { name: 'Assistant' })).toContainText('Hello from the server. You said: ping');
});
