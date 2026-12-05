import { test, expect } from '../../src/fixtures';

test.describe('UI - Sign in', () => {
  test('customer signs in and sees their accounts @smoke', async ({ page, loginPage, dashboardPage, customer }) => {
    await loginPage.goto();
    await loginPage.login(customer.username, customer.password);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(dashboardPage.welcome).toHaveText('Welcome, Jane Tester');
    await expect(dashboardPage.accountRows).toHaveCount(2);
  });

  test('wrong credentials show an error and keep the user out', async ({ page, loginPage, customer }) => {
    await loginPage.goto();
    await loginPage.login(customer.username, 'wrong');

    await expect(loginPage.error).toHaveText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('without a session, the dashboard redirects to sign in', async ({ page, dashboardPage }) => {
    await dashboardPage.goto();
    await expect(page).toHaveURL(/\/login$/);
  });
});
