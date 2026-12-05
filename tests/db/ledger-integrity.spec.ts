import { test, expect } from '../../src/fixtures';

// Tests de integridad de datos: verifican con SQL lo que la API afirma.
test.describe('BD - Integridad contable', () => {
  test('una transferencia genera exactamente un débito y un crédito que suman 0', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    const res = await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 42.1 });
    const { id } = await res.json();

    expect(db.ledgerEntriesFor(id)).toEqual([
      { account_id: checking, amount_cents: -4210 },
      { account_id: savings, amount_cents: 4210 },
    ]);
  });

  test('el saldo en BD coincide con el que devuelve la API (en centavos)', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 0.1 });
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 0.2 });

    // 0.1 + 0.2 en float da 0.30000000000000004: guardar centavos evita ese error.
    expect(db.balanceCents(checking)).toBe(99970);
    expect(await api.balanceOf(checking)).toBe(999.7);
  });

  test('una transferencia rechazada no deja rastros en la BD', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 5000 }); // saldo insuficiente
    expect(db.balanceCents(checking)).toBe(100000);
    expect(db.balanceCents(savings)).toBe(50000);
  });

  test('invariante global: todo el libro contable cuadra y no hay saldos negativos', async ({ db }) => {
    // Este test revisa TODA la base: si cualquier otro test o bug descuadró dinero, falla.
    expect(db.unbalancedTransfers()).toEqual([]);
    expect(db.accountsWithNegativeBalance()).toEqual([]);
  });
});
