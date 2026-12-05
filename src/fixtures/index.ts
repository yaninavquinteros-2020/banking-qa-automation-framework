import { test as base, expect } from '@playwright/test';
import { BankApi } from '../api/bank-api';
import { createCustomer, type Customer } from '../data/customer-factory';
import { BankDb } from '../db/bank-db';
import { LoginPage } from '../pages/login-page';
import { DashboardPage } from '../pages/dashboard-page';
import { TransferPage } from '../pages/transfer-page';
import { AssistantPage } from '../pages/assistant-page';

// Fixtures: the "platform" every test reuses.
// A test asks for what it needs by name ({ customer, api, db, ... }) and Playwright
// creates it before the test and cleans it up afterwards.
type Fixtures = {
  customer: Customer; // brand-new customer with 2 accounts ($1,000 checking, $500 savings)
  api: BankApi; // API client already authenticated as `customer`
  db: BankDb; // read-only SQL access
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  transferPage: TransferPage;
  assistantPage: AssistantPage;
  loggedInPage: DashboardPage; // browser already signed in as `customer`
};

export const test = base.extend<Fixtures>({
  customer: async ({ request }, use) => {
    await use(await createCustomer(request));
  },

  api: async ({ request, customer }, use) => {
    const api = new BankApi(request);
    const res = await api.login(customer.username, customer.password);
    expect(res.status(), 'test customer login').toBe(200);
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
  assistantPage: async ({ page }, use) => use(new AssistantPage(page)),

  // Sign in through the API and inject the token: faster and more stable than a UI login in every test.
  // The UI login itself is tested ONCE, in its own spec.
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
