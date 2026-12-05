import { test, expect } from '../../src/fixtures';

test.describe('UI - Transferencias', () => {
  test('el cliente hace una transferencia y el saldo se actualiza @smoke', async ({ page, loggedInPage, transferPage, customer, api }) => {
    const [checking, savings] = customer.accountIds;

    await transferPage.goto();
    await transferPage.transfer({ fromAccountId: checking, toAccountId: savings, amount: 150.5, description: 'Alquiler' });

    await expect(transferPage.success).toContainText('150,50');
    // Verificación cruzada: lo que muestra la UI coincide con el backend.
    expect(await api.balanceOf(checking)).toBe(849.5);

    await page.getByTestId('nav-dashboard').click();
    await expect(loggedInPage.balanceOf(checking)).toContainText('849,50');
    await expect(loggedInPage.transferRows.first()).toContainText('Alquiler');
  });

  test('saldo insuficiente muestra error y no mueve dinero', async ({ loggedInPage: _, transferPage, customer, api }) => {
    const [checking, savings] = customer.accountIds;

    await transferPage.goto();
    await transferPage.transfer({ fromAccountId: checking, toAccountId: savings, amount: 999999 });

    await expect(transferPage.error).toHaveText('Saldo insuficiente');
    await expect(transferPage.success).toBeHidden();
    expect(await api.balanceOf(checking)).toBe(1000);
  });

  test('doble clic en "Transferir" no duplica el pago', async ({ loggedInPage: _, transferPage, customer, api }) => {
    const [checking, savings] = customer.accountIds;
    await transferPage.goto();
    await transferPage.amount.fill('10');
    await transferPage.submit.dblclick();

    await expect(transferPage.success).toBeVisible();
    await expect.poll(() => api.balanceOf(checking)).toBe(990);
  });
});
