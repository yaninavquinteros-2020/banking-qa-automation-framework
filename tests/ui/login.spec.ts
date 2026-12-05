import { test, expect } from '../../src/fixtures';

test.describe('UI - Login', () => {
  test('el cliente entra y ve sus cuentas @smoke', async ({ page, loginPage, dashboardPage, customer }) => {
    await loginPage.goto();
    await loginPage.login(customer.username, customer.password);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(dashboardPage.welcome).toHaveText('Hola, Ana QA');
    await expect(dashboardPage.accountRows).toHaveCount(2);
  });

  test('credenciales incorrectas muestran un error y no dejan entrar', async ({ page, loginPage, customer }) => {
    await loginPage.goto();
    await loginPage.login(customer.username, 'mal');

    await expect(loginPage.error).toHaveText('Usuario o contraseña incorrectos');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('sin sesión, el dashboard redirige al login', async ({ page, dashboardPage }) => {
    await dashboardPage.goto();
    await expect(page).toHaveURL(/\/login$/);
  });
});
