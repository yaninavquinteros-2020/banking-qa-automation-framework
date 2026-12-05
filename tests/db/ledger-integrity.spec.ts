import { test, expect } from '../../src/fixtures';

// Data-integrity tests: verify with SQL what the API claims.
test.describe('DB - Ledger integrity', () => {
  test('a transfer creates exactly one debit and one credit that sum to 0', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    const res = await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 42.1 });
    const { id } = await res.json();

    expect(db.ledgerEntriesFor(id)).toEqual([
      { account_id: checking, amount_cents: -4210 },
      { account_id: savings, amount_cents: 4210 },
    ]);
  });

  test('the DB balance matches the API balance (stored in cents)', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 0.1 });
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 0.2 });

    // In floating point 0.1 + 0.2 = 0.30000000000000004: storing cents avoids that error.
    expect(db.balanceCents(checking)).toBe(99970);
    expect(await api.balanceOf(checking)).toBe(999.7);
  });

  test('a rejected transfer leaves no trace in the DB', async ({ api, customer, db }) => {
    const [checking, savings] = customer.accountIds;
    await api.createTransfer({ fromAccountId: checking, toAccountId: savings, amount: 5000 }); // insufficient funds
    expect(db.balanceCents(checking)).toBe(100000);
    expect(db.balanceCents(savings)).toBe(50000);
  });

  test('global invariant: the whole ledger balances and no balance is negative', async ({ db }) => {
    // Checks the ENTIRE database: if any other test or bug unbalanced money, this fails.
    expect(db.unbalancedTransfers()).toEqual([]);
    expect(db.accountsWithNegativeBalance()).toEqual([]);
  });
});
