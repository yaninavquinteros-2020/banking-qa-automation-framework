import { test, expect } from '../../src/fixtures';

test.describe('UI - Asistente', () => {
  test('el cliente pregunta su saldo en el chat y recibe respuesta', async ({ page, loggedInPage }) => {
    await loggedInPage.welcome.waitFor();
    await page.getByRole('link', { name: 'Asistente' }).click();
    await page.getByLabel('Tu pregunta').fill('¿Cuál es el límite diario?');
    await page.getByRole('button', { name: 'Enviar' }).click();

    await expect(page.getByTestId('chat-user-msg')).toHaveText('¿Cuál es el límite diario?');
    await expect(page.getByTestId('chat-bot-msg')).toContainText('10.000');
  });

  test('el chat muestra texto, no ejecuta HTML (XSS)', async ({ page, loggedInPage }) => {
    await loggedInPage.welcome.waitFor();
    await page.goto('/assistant');
    const payload = '<img src=x onerror="window.__xss=1">';
    await page.getByLabel('Tu pregunta').fill(payload);
    await page.getByRole('button', { name: 'Enviar' }).click();

    await expect(page.getByTestId('chat-user-msg')).toHaveText(payload);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});
