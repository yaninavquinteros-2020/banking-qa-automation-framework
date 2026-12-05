import { test, expect } from '../../src/fixtures';

test.describe('UI - Assistant', () => {
  test('customer asks a question in the chat and gets an answer', async ({ loggedInPage, assistantPage }) => {
    await loggedInPage.assistantLink.click();
    await assistantPage.ask("What's the daily transfer limit?");

    await expect(assistantPage.userMessages).toHaveText("What's the daily transfer limit?");
    await expect(assistantPage.botMessages).toContainText('$10,000');
  });

  test('chat renders text, it never executes HTML (XSS)', async ({ page, loggedInPage: _, assistantPage }) => {
    await assistantPage.goto();
    const payload = '<img src=x onerror="window.__xss=1">';
    await assistantPage.ask(payload);

    await expect(assistantPage.userMessages).toHaveText(payload);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});
