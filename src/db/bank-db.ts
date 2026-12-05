import { DatabaseSync } from 'node:sqlite';

// Acceso de SOLO LECTURA a la base del banco demo para validar con SQL
// lo que la API y la UI dicen. "Confía, pero verifica en la base".
export class BankDb {
  private db: DatabaseSync;

  constructor(path = process.env.DB_PATH ?? '.data/test-bank.db') {
    this.db = new DatabaseSync(path, { readOnly: true });
  }

  balanceCents(accountId: number): number {
    const row = this.db.prepare('SELECT balance_cents FROM accounts WHERE id = ?').get(accountId) as { balance_cents: number };
    return row.balance_cents;
  }

  /** Asientos contables de una transferencia (doble partida: deben ser 2 y sumar 0). */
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

  /** Transferencias cuyo libro contable NO cuadra. En un banco sano, esto devuelve 0 filas. */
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

  /** Cuentas con saldo negativo (nunca debería pasar: lo impide la regla de negocio y un CHECK en la tabla). */
  accountsWithNegativeBalance() {
    return this.db.prepare('SELECT id, balance_cents FROM accounts WHERE balance_cents < 0').all();
  }

  close() {
    this.db.close();
  }
}
