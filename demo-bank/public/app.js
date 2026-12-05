// UI logic. The session token lives in sessionStorage. Every element has a data-testid
// or an accessible label so tests don't depend on CSS classes or layout.
const api = async (path, opts = {}) => {
  const res = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('token') ?? ''}`, ...(opts.headers ?? {}) } });
  const body = await res.json();
  return { ok: res.ok, status: res.status, body };
};
const fmt = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const label = (type) => (type === 'CHECKING' ? 'Checking' : 'Savings');
const requireLogin = () => { if (!sessionStorage.getItem('token')) location.href = '/login'; };

window.pages = {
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
    document.querySelector('[data-testid=welcome]').textContent = `Welcome, ${sessionStorage.getItem('fullName')}`;
    const { body: accounts } = await api('/api/accounts');
    const tbody = document.querySelector('[data-testid=accounts-table] tbody');
    tbody.replaceChildren(...accounts.map((a) => {
      const tr = document.createElement('tr');
      tr.dataset.testid = 'account-row'; tr.dataset.accountId = a.id;
      for (const [id, text] of [['account-type', label(a.type)], ['account-number', a.accountNumber], ['account-balance', fmt(a.balance)]]) {
        const td = document.createElement('td'); td.dataset.testid = id; td.textContent = text; tr.append(td);
      }
      return tr;
    }));
    const { body: transfers } = await api('/api/transfers');
    document.querySelector('[data-testid=transfers-table] tbody').replaceChildren(...transfers.map((t) => {
      const tr = document.createElement('tr'); tr.dataset.testid = 'transfer-row';
      for (const text of [t.id, t.description ?? '', fmt(t.amount)]) { const td = document.createElement('td'); td.textContent = text; tr.append(td); }
      return tr;
    }));
  },
  async transfer() {
    requireLogin();
    const { body: accounts } = await api('/api/accounts');
    for (const sel of ['#from', '#to']) {
      document.querySelector(sel).replaceChildren(...accounts.map((a) => new Option(`${label(a.type)} ••${a.accountNumber.slice(-4)} (${fmt(a.balance)})`, a.id)));
    }
    if (accounts[1]) document.querySelector('#to').value = String(accounts[1].id);
    document.querySelector('#transfer-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const btn = f.querySelector('button'); btn.disabled = true; // prevents double submission
      const r = await api('/api/transfers', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ fromAccountId: Number(f.from.value), toAccountId: Number(f.to.value), amount: Number(f.amount.value), description: f.description.value }) });
      btn.disabled = false;
      const ok = document.querySelector('[data-testid=transfer-success]'); const err = document.querySelector('[data-testid=transfer-error]');
      ok.hidden = !r.ok; err.hidden = r.ok;
      if (r.ok) ok.textContent = `Transfer #${r.body.id} completed for ${fmt(r.body.amount)}`; else err.textContent = r.body.error.message;
    });
  },
  assistant() {
    requireLogin();
    const log = document.querySelector('[data-testid=chat-log]');
    // textContent (never innerHTML): chat text is rendered as text, so injected HTML can't run (XSS).
    const add = (who, text) => { const d = document.createElement('div'); d.className = `msg ${who}`; d.dataset.testid = who === 'user' ? 'chat-user-msg' : 'chat-bot-msg'; d.textContent = text; log.append(d); };
    document.querySelector('#chat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = e.target.message; const text = input.value.trim(); if (!text) return;
      add('user', text); input.value = '';
      const r = await api('/api/assistant', { method: 'POST', body: JSON.stringify({ message: text }) });
      add('bot', r.ok ? r.body.reply : r.body.error.message);
    });
  },
};
