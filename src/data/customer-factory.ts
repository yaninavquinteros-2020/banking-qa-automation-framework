import type { APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Test data factory. Every test asks for a BRAND-NEW customer with the balances it needs.
// Benefits: independent tests, safe parallelism, no stale data from previous runs.
export type AccountSeed = { type: 'CHECKING' | 'SAVINGS'; balance: number };
export type Customer = { userId: number; username: string; password: string; accountIds: number[] };

export async function createCustomer(
  request: APIRequestContext,
  overrides: { accounts?: AccountSeed[]; fullName?: string } = {},
): Promise<Customer> {
  const res = await request.post('/api/test/customers', {
    data: {
      username: `qa_${randomUUID().slice(0, 8)}`,
      fullName: overrides.fullName ?? 'Jane Tester',
      accounts: overrides.accounts ?? [
        { type: 'CHECKING', balance: 1000 },
        { type: 'SAVINGS', balance: 500 },
      ],
    },
  });
  if (res.status() !== 201) throw new Error(`Could not create test customer: ${res.status()} ${await res.text()}`);
  return res.json();
}
