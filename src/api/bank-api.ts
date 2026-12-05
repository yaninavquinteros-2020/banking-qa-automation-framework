import type { APIRequestContext, APIResponse } from '@playwright/test';

// Cliente de API tipado. Los tests hablan con este cliente, no con URLs sueltas:
// si cambia un endpoint, se corrige en UN solo lugar.
export type Account = { id: number; iban: string; type: 'CHECKING' | 'SAVINGS'; currency: string; balance: number };
export type Transfer = { id: number; fromAccountId: number; toAccountId: number; amount: number; description: string | null; status: string; createdAt: string };
export type TransferRequest = { fromAccountId: number; toAccountId: number; amount: number; description?: string };
export type ApiError = { error: { code: string; message: string } };

export class BankApi {
  private token?: string;

  constructor(private readonly request: APIRequestContext) {}

  private headers(extra: Record<string, string> = {}) {
    return { ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}), ...extra };
  }

  async login(username: string, password: string): Promise<APIResponse> {
    const res = await this.request.post('/api/auth/login', { data: { username, password } });
    if (res.ok()) this.token = (await res.json()).token;
    return res;
  }

  /** Cambia el token a mano (útil para probar tokens inválidos). */
  useToken(token: string | undefined) {
    this.token = token;
    return this;
  }

  getAccounts() {
    return this.request.get('/api/accounts', { headers: this.headers() });
  }

  getAccount(id: number) {
    return this.request.get(`/api/accounts/${id}`, { headers: this.headers() });
  }

  getTransfers() {
    return this.request.get('/api/transfers', { headers: this.headers() });
  }

  createTransfer(body: TransferRequest | Record<string, unknown>, opts: { idempotencyKey?: string } = {}) {
    return this.request.post('/api/transfers', {
      headers: this.headers(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}),
      data: body,
    });
  }

  askAssistant(message: string) {
    return this.request.post('/api/assistant', { headers: this.headers(), data: { message }, timeout: 60_000 });
  }

  async balanceOf(accountId: number): Promise<number> {
    const res = await this.getAccount(accountId);
    return ((await res.json()) as Account).balance;
  }
}
