import { test as base, expect } from '@playwright/test';
import { BankApi } from '../api/bank-api';
import { createCustomer, type Customer } from '../data/customer-factory';
import { BankDb } from '../db/bank-db';
import { LoginPage } from '../pages/login-page';
import { DashboardPage } from '../pages/dashboard-page';
import { TransferPage } from '../pages/transfer-page';

// Fixtures: la "plataforma" que reutilizan todos los tests.
// Un test pide lo que necesita por nombre ({ customer, api, db, ... }) y Playwright
// se encarga de crearlo antes y limpiarlo después.
type Fixtures = {
  customer: Customer; // cliente nuevo con 2 cuentas (1000 EUR y 500 EUR)
  api: BankApi; // cliente de API ya autenticado como `customer`
  db: BankDb; // acceso SQL de solo lectura
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  transferPage: TransferPage;
  loggedInPage: DashboardPage; // navegador ya logueado como `customer`
};

export const test = base.extend<Fixtures>({
  customer: async ({ request }, use) => {
    await use(await createCustomer(request));
  },

  api: async ({ request, customer }, use) => {
    const api = new BankApi(request);
    const res = await api.login(customer.username, customer.password);
    expect(res.status(), 'login del cliente de prueba').toBe(200);
    await use(api);
  },

  db: async ({}, use) => {
    const db = new BankDb();
    await use(db);
    db.close();
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  dashboardPage: async ({ page }, use) => use(new DashboardPage(page)),
  transferPage: async ({ page }, use) => use(new TransferPage(page)),

  // Login por API + inyección del token: más rápido y estable que loguearse por UI en cada test.
  // El login por UI se prueba UNA vez en su propio spec.
  loggedInPage: async ({ page, request, customer }, use) => {
    const res = await request.post('/api/auth/login', { data: { username: customer.username, password: customer.password } });
    const { token, user } = await res.json();
    await page.addInitScript(([t, name]) => {
      sessionStorage.setItem('token', t);
      sessionStorage.setItem('fullName', name);
    }, [token, user.fullName] as const);
    const dashboard = new DashboardPage(page);
    await dashboard.goto();
    await use(dashboard);
  },
});

export { expect };
