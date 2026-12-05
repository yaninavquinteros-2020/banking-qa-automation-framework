import type { APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Fábrica de datos de prueba. Cada test pide un cliente NUEVO con los saldos que necesita.
// Ventajas: tests independientes, paralelizables y sin "datos de la semana pasada" en la base.
export type AccountSeed = { type: 'CHECKING' | 'SAVINGS'; balance: number };
export type Customer = { userId: number; username: string; password: string; accountIds: number[] };

export async function createCustomer(
  request: APIRequestContext,
  overrides: { accounts?: AccountSeed[]; fullName?: string } = {},
): Promise<Customer> {
  const res = await request.post('/api/test/customers', {
    data: {
      username: `qa_${randomUUID().slice(0, 8)}`,
      fullName: overrides.fullName ?? 'Ana QA',
      accounts: overrides.accounts ?? [
        { type: 'CHECKING', balance: 1000 },
        { type: 'SAVINGS', balance: 500 },
      ],
    },
  });
  if (res.status() !== 201) throw new Error(`No se pudo crear el cliente de prueba: ${res.status()} ${await res.text()}`);
  return res.json();
}
