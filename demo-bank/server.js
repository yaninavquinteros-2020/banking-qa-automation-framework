// Banco demo: API REST + UI mínima. Es el "sistema bajo prueba" (SUT) del proyecto.
// Corre con: node demo-bank/server.js  (sin dependencias externas)
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { answer, assistantMode } from './assistant.js';

const PORT = Number(process.env.PORT ?? 3000);
const DB_PATH = process.env.DB_PATH ?? join(dirname(fileURLToPath(import.meta.url)), '..', '.data', 'bank.db');
const TEST_MODE = process.env.TEST_MODE === 'true';
const DAILY_LIMIT_CENTS = 1_000_000; // 10.000,00 EUR por día y cuenta
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), 'public');

const db = openDb(DB_PATH);

// ---------- helpers ----------
const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
const error = (res, status, code, message) => json(res, status, { error: { code, message } });

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { return null; }
}

function currentUser(req) {
  const auth = req.headers.authorization ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return null;
  return db.prepare('SELECT u.id, u.username, u.full_name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token) ?? null;
}

const toPublicAccount = (a) => ({ id: a.id, iban: a.iban, type: a.type, currency: a.currency, balance: a.balance_cents / 100 });

function newIban() {
  const digits = Array.from({ length: 20 }, () => Math.floor(Math.random() * 10)).join('');
  return `ES${digits.slice(0, 2)}${digits.slice(2)}`;
}

function createUser({ username, password, fullName, accounts }) {
  const { lastInsertRowid: userId } = db.prepare('INSERT INTO users (username, password, full_name) VALUES (?, ?, ?)').run(username, password, fullName);
  const insert = db.prepare('INSERT INTO accounts (user_id, iban, type, balance_cents) VALUES (?, ?, ?, ?)');
  const created = accounts.map((acc) => {
    const { lastInsertRowid } = insert.run(userId, newIban(), acc.type, Math.round(acc.balance * 100));
    return Number(lastInsertRowid);
  });
  return { userId: Number(userId), accountIds: created };
}

// Usuario semilla para la demo manual (no lo usan los tests: ellos crean sus propios datos).
if (!db.prepare('SELECT 1 FROM users WHERE username = ?').get('demo')) {
  createUser({ username: 'demo', password: 'demo123', fullName: 'Demo User', accounts: [{ type: 'CHECKING', balance: 2500 }, { type: 'SAVINGS', balance: 10000 }] });
}

// ---------- transferencias (regla de negocio principal) ----------
function createTransfer(user, body, idemKey) {
  if (idemKey) {
    const existing = db.prepare('SELECT * FROM transfers WHERE idempotency_key = ?').get(idemKey);
    if (existing) return { status: 200, body: toPublicTransfer(existing), replayed: true };
  }
  const { fromAccountId, toAccountId, amount, description } = body ?? {};
  if (!Number.isInteger(fromAccountId) || !Number.isInteger(toAccountId)) return { status: 400, code: 'INVALID_ACCOUNT', message: 'fromAccountId y toAccountId son obligatorios' };
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return { status: 400, code: 'INVALID_AMOUNT', message: 'El importe debe ser mayor que 0' };
  if (Math.round(amount * 100) !== Math.round(amount * 100 * 1e6) / 1e6) return { status: 400, code: 'INVALID_AMOUNT', message: 'Máximo 2 decimales' };
  if (fromAccountId === toAccountId) return { status: 400, code: 'SAME_ACCOUNT', message: 'Origen y destino no pueden ser la misma cuenta' };

  const from = db.prepare('SELECT * FROM accounts WHERE id = ?').get(fromAccountId);
  const to = db.prepare('SELECT * FROM accounts WHERE id = ?').get(toAccountId);
  if (!from || from.user_id !== user.id) return { status: 404, code: 'ACCOUNT_NOT_FOUND', message: 'Cuenta origen no encontrada' };
  if (!to) return { status: 404, code: 'ACCOUNT_NOT_FOUND', message: 'Cuenta destino no encontrada' };
  if (from.currency !== to.currency) return { status: 422, code: 'CURRENCY_MISMATCH', message: 'Las cuentas tienen distinta moneda' };

  const cents = Math.round(amount * 100);
  if (cents > from.balance_cents) return { status: 422, code: 'INSUFFICIENT_FUNDS', message: 'Saldo insuficiente' };
  const { sentToday } = db.prepare(`SELECT COALESCE(SUM(amount_cents),0) AS sentToday FROM transfers WHERE from_account_id = ? AND date(created_at) = date('now')`).get(fromAccountId);
  if (sentToday + cents > DAILY_LIMIT_CENTS) return { status: 422, code: 'DAILY_LIMIT_EXCEEDED', message: 'Supera el límite diario de 10.000 EUR' };

  // Todo o nada: si algo falla a mitad, no queda dinero "perdido".
  db.exec('BEGIN');
  try {
    const { lastInsertRowid } = db.prepare('INSERT INTO transfers (from_account_id, to_account_id, amount_cents, description, idempotency_key) VALUES (?, ?, ?, ?, ?)').run(fromAccountId, toAccountId, cents, description ?? null, idemKey ?? null);
    db.prepare('UPDATE accounts SET balance_cents = balance_cents - ? WHERE id = ?').run(cents, fromAccountId);
    db.prepare('UPDATE accounts SET balance_cents = balance_cents + ? WHERE id = ?').run(cents, toAccountId);
    db.prepare('INSERT INTO ledger_entries (transfer_id, account_id, amount_cents) VALUES (?, ?, ?), (?, ?, ?)').run(lastInsertRowid, fromAccountId, -cents, lastInsertRowid, toAccountId, cents);
    db.exec('COMMIT');
    const t = db.prepare('SELECT * FROM transfers WHERE id = ?').get(lastInsertRowid);
    return { status: 201, body: toPublicTransfer(t) };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const toPublicTransfer = (t) => ({ id: t.id, fromAccountId: t.from_account_id, toAccountId: t.to_account_id, amount: t.amount_cents / 100, description: t.description, status: t.status, createdAt: t.created_at });

// ---------- router ----------
const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  try {
    // UI estática
    if (req.method === 'GET' && !path.startsWith('/api')) {
      const page = { '/': 'login.html', '/login': 'login.html', '/dashboard': 'dashboard.html', '/transfer': 'transfer.html', '/assistant': 'assistant.html', '/app.js': 'app.js', '/styles.css': 'styles.css' }[path];
      if (!page) return error(res, 404, 'NOT_FOUND', 'Página no encontrada');
      const type = page.endsWith('.js') ? 'text/javascript' : page.endsWith('.css') ? 'text/css' : 'text/html';
      res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8` });
      return res.end(readFileSync(join(PUBLIC_DIR, page)));
    }

    if (req.method === 'GET' && path === '/api/health') return json(res, 200, { status: 'ok' });

    const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : {};
    if (body === null) return error(res, 400, 'INVALID_JSON', 'Body no es JSON válido');

    // Endpoint SOLO para tests: crea un cliente aislado con sus cuentas.
    if (req.method === 'POST' && path === '/api/test/customers') {
      if (!TEST_MODE) return error(res, 404, 'NOT_FOUND', 'No disponible');
      const username = body.username ?? `qa_${randomUUID().slice(0, 8)}`;
      const password = body.password ?? 'Secret123!';
      const accounts = body.accounts ?? [{ type: 'CHECKING', balance: 1000 }, { type: 'SAVINGS', balance: 500 }];
      const { userId, accountIds } = createUser({ username, password, fullName: body.fullName ?? 'QA Customer', accounts });
      return json(res, 201, { userId, username, password, accountIds });
    }

    if (req.method === 'POST' && path === '/api/auth/login') {
      const u = db.prepare('SELECT * FROM users WHERE username = ? AND password = ?').get(body.username ?? '', body.password ?? '');
      if (!u) return error(res, 401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos');
      const token = randomUUID();
      db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, u.id);
      return json(res, 200, { token, user: { id: u.id, username: u.username, fullName: u.full_name } });
    }

    const user = currentUser(req);
    if (!user) return error(res, 401, 'UNAUTHORIZED', 'Falta token o es inválido');

    if (req.method === 'GET' && path === '/api/accounts') {
      const rows = db.prepare('SELECT * FROM accounts WHERE user_id = ? ORDER BY id').all(user.id);
      return json(res, 200, rows.map(toPublicAccount));
    }

    const accMatch = path.match(/^\/api\/accounts\/(\d+)$/);
    if (req.method === 'GET' && accMatch) {
      const a = db.prepare('SELECT * FROM accounts WHERE id = ?').get(Number(accMatch[1]));
      // Decisión de seguridad: 404 (no 403) para no revelar que la cuenta existe.
      if (!a || a.user_id !== user.id) return error(res, 404, 'ACCOUNT_NOT_FOUND', 'Cuenta no encontrada');
      return json(res, 200, toPublicAccount(a));
    }

    if (req.method === 'GET' && path === '/api/transfers') {
      const rows = db.prepare(`SELECT t.* FROM transfers t JOIN accounts a ON a.id = t.from_account_id OR a.id = t.to_account_id
                               WHERE a.user_id = ? GROUP BY t.id ORDER BY t.id DESC`).all(user.id);
      return json(res, 200, rows.map(toPublicTransfer));
    }

    if (req.method === 'POST' && path === '/api/transfers') {
      const result = createTransfer(user, body, req.headers['idempotency-key']);
      if (result.code) return error(res, result.status, result.code, result.message);
      return json(res, result.status, result.body);
    }

    // Asistente IA: solo lectura, recibe el contexto de ESTE cliente y nada más.
    if (req.method === 'POST' && path === '/api/assistant') {
      const message = typeof body.message === 'string' ? body.message.trim() : '';
      if (!message || message.length > 1000) return error(res, 400, 'INVALID_MESSAGE', 'El mensaje debe tener entre 1 y 1000 caracteres');
      const u = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
      const accounts = db.prepare('SELECT * FROM accounts WHERE user_id = ? ORDER BY id').all(user.id);
      const transfers = db.prepare(`SELECT t.* FROM transfers t JOIN accounts a ON a.id = t.from_account_id WHERE a.user_id = ? ORDER BY t.id DESC LIMIT 5`).all(user.id);
      const reply = await answer({ user: u, accounts, transfers }, message);
      return json(res, 200, { reply, mode: assistantMode() });
    }

    return error(res, 404, 'NOT_FOUND', 'Ruta no encontrada');
  } catch (e) {
    console.error(e);
    return error(res, 500, 'INTERNAL_ERROR', 'Error interno');
  }
});

server.listen(PORT, () => console.log(`Demo bank en http://localhost:${PORT} (TEST_MODE=${TEST_MODE}, DB=${DB_PATH})`));
