import { test, expect } from '../../src/fixtures';
import { createCustomer } from '../../src/data/customer-factory';

test.describe('API - Accounts', () => {
  test('customer sees their accounts with the correct contract @smoke', async ({ api, customer }) => {
    const res = await api.getAccounts();
    expect(res.status()).toBe(200);
    const accounts = await res.json();
    expect(accounts).toHaveLength(2);
    // Contract validation: shape and type of every field.
    for (const acc of accounts) {
      expect(acc).toEqual({
        id: expect.any(Number),
        accountNumber: expect.stringMatching(/^\d{10}$/),
        type: expect.stringMatching(/^(CHECKING|SAVINGS)$/),
        currency: 'USD',
        balance: expect.any(Number),
      });
    }
    expect(accounts.map((a: { id: number }) => a.id)).toEqual(customer.accountIds);
  });

  test("a customer can NOT read another customer's account (BOLA/IDOR)", async ({ api, request }) => {
    const otherCustomer = await createCustomer(request);
    const res = await api.getAccount(otherCustomer.accountIds[0]);
    // 404, not 403: we don't reveal that the account exists.
    expect(res.status()).toBe(404);
  });
});
