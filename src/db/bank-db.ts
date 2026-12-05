import { DatabaseSync } from 'node:sqlite';

// READ-ONLY access to the demo bank's database, to verify with SQL
// what the API and UI claim. "Trust, but verify in the database."
export class BankDb {
  private db: DatabaseSync;

  constructor(path = process.env.DB_PATH ?? '.data/test-bank.db') {
    this.db = new DatabaseSync(path, { readOnly: true });
  }

  balanceCents(accountId: number): number {
    const row = this.db.prepare('SELECT balance_cents FROM accounts WHERE id = ?').get(accountId) as { balance_cents: number };
    return row.balance_cents;
  }

  /** Ledger entries for one transfer (double entry: there must be 2 and they must sum to 0). */
  ledgerEntriesFor(transferId: number) {
    return this.db.prepare('SELECT account_id, amount_cents FROM ledger_entries WHERE transfer_id = ? ORDER BY amount_cents').all(transferId) as {
      account_id: number;
      amount_cents: number;
    }[];
  }

  countTransfersByIdempotencyKey(key: string): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM transfers WHERE idempotency_key = ?').get(key) as { n: number };
    return row.n;
  }

  /** Transfers whose ledger does NOT balance. In a healthy bank this returns 0 rows. */
  unbalancedTransfers() {
    return this.db
      .prepare(
        `SELECT t.id, COUNT(l.id) AS entries, COALESCE(SUM(l.amount_cents), 0) AS net
         FROM transfers t LEFT JOIN ledger_entries l ON l.transfer_id = t.id
         GROUP BY t.id
         HAVING entries <> 2 OR net <> 0`,
      )
      .all();
  }

  /** Accounts with a negative balance (must never happen: blocked by a business rule and a CHECK constraint). */
  accountsWithNegativeBalance() {
    return this.db.prepare('SELECT id, balance_cents FROM accounts WHERE balance_cents < 0').all();
  }

  close() {
    this.db.close();
  }
}
