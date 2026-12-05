import { test, expect } from '../../src/fixtures';

test.describe('UI - Transfers', () => {
  test('customer makes a transfer and the balance updates @smoke', async ({ page, loggedInPage, transferPage, customer, api }) => {
    const [checking, savings] = customer.accountIds;

    await transferPage.goto();
    await transferPage.transfer({ fromAccountId: checking, toAccountId: savings, amount: 150.5, memo: 'Rent' });

    await expect(transferPage.success).toContainText('$150.50');
    // Cross-check: what the UI shows matches the backend.
    expect(await api.balanceOf(checking)).toBe(849.5);

    await page.getByTestId('nav-dashboard').click();
    await expect(loggedInPage.balanceOf(checking)).toHaveText('$849.50');
    await expect(loggedInPage.transferRows.first()).toContainText('Rent');
  });

  test('insufficient funds shows an error and moves no money', async ({ loggedInPage: _, transferPage, customer, api }) => {
    const [checking, savings] = customer.accountIds;

    await transferPage.goto();
    await transferPage.transfer({ fromAccountId: checking, toAccountId: savings, amount: 999999 });

    await expect(transferPage.error).toHaveText('Insufficient funds');
    await expect(transferPage.success).toBeHidden();
    expect(await api.balanceOf(checking)).toBe(1000);
  });

  test('double-clicking "Transfer" does not duplicate the payment', async ({ loggedInPage: _, transferPage, customer, api }) => {
    const [checking] = customer.accountIds;
    await transferPage.goto();
    await transferPage.amount.fill('10');
    await transferPage.submit.dblclick();

    await expect(transferPage.success).toBeVisible();
    await expect.poll(() => api.balanceOf(checking)).toBe(990);
  });
});
