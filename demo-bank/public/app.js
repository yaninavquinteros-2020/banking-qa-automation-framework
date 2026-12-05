// JS de la UI. Usa sessionStorage para el token. Todos los elementos tienen data-testid
// para que los tests no dependan de clases CSS ni textos que cambian.
const api = async (path, opts = {}) => {
  const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('token') ?? ''}`, ...(opts.headers ?? {}) } });
  const body = await res.json();
  return { ok: res.ok, status: res.status, body };
};
const fmt = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
const requireLogin = () => { if (!sessionStorage.getItem('token')) location.href = '/login'; };

window.pages = {
  assistant() {
    requireLogin();
    const log = document.querySelector('[data-testid=chat-log]');
    const add = (who, text) => { const d = document.createElement('div'); d.className = `msg ${who}`; d.dataset.testid = who === 'user' ? 'chat-user-msg' : 'chat-bot-msg'; d.textContent = text; log.append(d); };
    document.querySelector('#chat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = e.target.message; const text = input.value.trim(); if (!text) return;
      add('user', text); input.value = '';
      const r = await api('/api/assistant', { method: 'POST', body: JSON.stringify({ message: text }) });
      add('bot', r.ok ? r.body.reply : r.body.error.message);
    });
  },
  login() {
    document.querySelector('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: e.target.username.value, password: e.target.password.value }) });
      if (!r.ok) { const el = document.querySelector('[data-testid=login-error]'); el.textContent = r.body.error.message; el.hidden = false; return; }
      sessionStorage.setItem('token', r.body.token);
      sessionStorage.setItem('fullName', r.body.user.fullName);
      location.href = '/dashboard';
    });
  },
  async dashboard() {
    requireLogin();
    document.querySelector('[data-testid=welcome]').textContent = `Hola, ${sessionStorage.getItem('fullName')}`;
    const { body: accounts } = await api('/api/accounts');
    document.querySelector('[data-testid=accounts-table] tbody').innerHTML = accounts.map((a) =>
      `<tr data-testid="account-row" data-account-id="${a.id}"><td data-testid="account-type">${a.type}</td><td data-testid="account-iban">${a.iban}</td><td data-testid="account-balance">${fmt(a.balance)}</td></tr>`).join('');
    const { body: transfers } = await api('/api/transfers');
    document.querySelector('[data-testid=transfers-table] tbody').innerHTML = transfers.map((t) =>
      `<tr data-testid="transfer-row"><td>${t.id}</td><td>${t.description ?? ''}</td><td>${fmt(t.amount)}</td></tr>`).join('');
  },
  async transfer() {
    requireLogin();
    const { body: accounts } = await api('/api/accounts');
    const opts = accounts.map((a) => `<option value="${a.id}">${a.type} - ${a.iban} (${fmt(a.balance)})</option>`).join('');
    document.querySelector('#from').innerHTML = opts;
    document.querySelector('#to').innerHTML = opts;
    if (accounts[1]) document.querySelector('#to').value = String(accounts[1].id);
    document.querySelector('#transfer-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const btn = f.querySelector('button'); btn.disabled = true; // evita doble envío
      const r = await api('/api/transfers', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ fromAccountId: Number(f.from.value), toAccountId: Number(f.to.value), amount: Number(f.amount.value), description: f.description.value }) });
      btn.disabled = false;
      const ok = document.querySelector('[data-testid=transfer-success]'); const err = document.querySelector('[data-testid=transfer-error]');
      ok.hidden = !r.ok; err.hidden = r.ok;
      if (r.ok) ok.textContent = `Transferencia #${r.body.id} realizada por ${fmt(r.body.amount)}`; else err.textContent = r.body.error.message;
    });
  },
};
