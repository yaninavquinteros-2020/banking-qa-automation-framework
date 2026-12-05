import { randomUUID } from 'node:crypto';
import { test, expect } from '../../src/fixtures';
import { createCustomer } from '../../src/data/customer-factory';
import { invalidTransferCases } from '../../src/data/transfer-cases';

test.describe('API - Transferencias', () => {
  test('transferencia entre cuentas propias mueve el dinero @smoke', async ({ api, customer }) => {
    const [checking, savings] = customer.accountIds;

    const res = await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 250.75, description: 'Ahorro mensual' });

    expect(res.status()).toBe(201);
    expect(await res.json()).toMatchObject({ fromAccountId: checking, toAccountId: savings, amount: 250.75, status: 'COMPLETED' });
    expect(await api.balanceOf(checking)).toBe(749.25);
    expect(await api.balanceOf(savings)).toBe(750.75);
  });

  test('transferencia a la cuenta de otro cliente', async ({ api, customer, request }) => {
    const beneficiary = await createCustomer(request, { accounts: [{ type: 'CHECKING', balance: 0 }] });
    const res = await api.createTransfer({ fromAccountId: customer.accountIds[0], toAccountId: beneficiary.accountIds[0], amount: 100 });
    expect(res.status()).toBe(201);
    expect(await api.balanceOf(customer.accountIds[0])).toBe(900);
  });

  test('se puede transferir el saldo exacto (valor límite)', async ({ api, customer }) => {
    const [checking, savings] = customer.accountIds;
    const res = await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 1000 });
    expect(res.status()).toBe(201);
    expect(await api.balanceOf(checking)).toBe(0);
  });

  // Data-driven: un test por cada fila de la tabla de casos inválidos.
  for (const c of invalidTransferCases) {
    test(`rechaza transferencia con ${c.name}`, async ({ api, customer }) => {
      const [checking, savings] = customer.accountIds;
      const res = await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: c.amount });
      expect(res.status()).toBe(c.status);
      expect((await res.json()).error.code).toBe(c.code);
      // Regla de oro: un rechazo NO debe mover dinero.
      expect(await api.balanceOf(checking)).toBe(1000);
    });
  }

  test('rechaza transferir a la misma cuenta', async ({ api, customer }) => {
    const [checking] = customer.accountIds;
    const res = await api.createTransfer({ fromAccountId: checking, toAccountId: checking, amount: 10 });
    expect(res.status()).toBe(400);
    expect((await res.json()).error.code).toBe('SAME_ACCOUNT');
  });

  test('no se puede debitar de una cuenta ajena', async ({ api, customer, request }) => {
    const victim = await createCustomer(request);
    const res = await api.createTransfer({ fromAccountId: victim.accountIds[0], toAccountId: customer.accountIds[0], amount: 10 });
    expect(res.status()).toBe(404);
  });

  test('respeta el límite diario de 10.000 EUR', async ({ request }) => {
    const rich = await createCustomer(request, { accounts: [{ type: 'CHECKING', balance: 20000 }, { type: 'SAVINGS', balance: 0 }] });
    const { BankApi } = await import('../../src/api/bank-api');
    const api = new BankApi(request);
    await api.login(rich.username, rich.password);
    const [from, to] = rich.accountIds;

    expect((await api.createTransfer({ fromAccountId: from, toAccountId: to, amount: 9999.99 })).status()).toBe(201);
    const res = await api.createTransfer({ fromAccountId: from, toAccountId: to, amount: 0.02 });
    expect(res.status()).toBe(422);
    expect((await res.json()).error.code).toBe('DAILY_LIMIT_EXCEEDED');
  });

  test('idempotencia: reenviar el mismo pago NO cobra dos veces', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    const key = randomUUID();
    const payload = { fromAccountId: checking, toAccountId: savings, amount: 100 };

    const first = await api.createTransfer(payload, { idempotencyKey: key });
    const retry = await api.createTransfer(payload, { idempotencyKey: key }); // simula un reintento por timeout de red

    expect(first.status()).toBe(201);
    expect(retry.status()).toBe(200);
    expect((await retry.json()).id).toBe((await first.json()).id);
    expect(await api.balanceOf(checking)).toBe(900);
    expect(db.countTransfersByIdempotencyKey(key)).toBe(1);
  });

  test('el historial muestra las transferencias del cliente', async ({ api, customer }) => {
    const [checking, savings] = customer.accountIds;
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 1, description: 'uno' });
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 2, description: 'dos' });

    const history = await (await api.getTransfers()).json();
    expect(history.map((t: { description: string }) => t.description)).toEqual(['dos', 'uno']);
  });
});
