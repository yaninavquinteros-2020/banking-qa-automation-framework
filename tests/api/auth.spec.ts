import { test, expect } from '../../src/fixtures';
import { BankApi } from '../../src/api/bank-api';

test.describe('API - Authentication', () => {
  test('valid login returns a token @smoke', async ({ request, customer }) => {
    const res = await new BankApi(request).login(customer.username, customer.password);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.token).toEqual(expect.any(String));
    expect(body.user).toMatchObject({ username: customer.username });
    expect(body.user).not.toHaveProperty('password'); // never expose credentials
  });

  test('wrong password returns 401', async ({ request, customer }) => {
    const res = await new BankApi(request).login(customer.username, 'wrong-password');
    expect(res.status()).toBe(401);
    expect((await res.json()).error.code).toBe('INVALID_CREDENTIALS');
  });

  test('protected endpoints reject requests without a token', async ({ request }) => {
    const res = await new BankApi(request).getAccounts();
    expect(res.status()).toBe(401);
  });

  test('protected endpoints reject an invalid token', async ({ request }) => {
    const res = await new BankApi(request).useToken('fake-token').getAccounts();
    expect(res.status()).toBe(401);
  });
});
