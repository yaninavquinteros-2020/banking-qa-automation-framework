import { test, expect } from '../../src/fixtures';
import { createCustomer } from '../../src/data/customer-factory';

test.describe('API - Cuentas', () => {
  test('el cliente ve sus cuentas con saldo y contrato correcto @smoke', async ({ api, customer }) => {
    const res = await api.getAccounts();
    expect(res.status()).toBe(200);
    const accounts = await res.json();
    expect(accounts).toHaveLength(2);
    // Validación de contrato: forma y tipos de cada campo.
    for (const acc of accounts) {
      expect(acc).toEqual({
        id: expect.any(Number),
        iban: expect.stringMatching(/^ES\d{20}$/),
        type: expect.stringMatching(/^(CHECKING|SAVINGS)$/),
        currency: 'EUR',
        balance: expect.any(Number),
      });
    }
    expect(accounts.map((a: { id: number }) => a.id)).toEqual(customer.accountIds);
  });

  test('un cliente NO puede ver la cuenta de otro cliente (BOLA/IDOR)', async ({ api, request }) => {
    const otherCustomer = await createCustomer(request);
    const res = await api.getAccount(otherCustomer.accountIds[0]);
    // 404 y no 403: no revelamos que la cuenta existe.
    expect(res.status()).toBe(404);
  });
});
