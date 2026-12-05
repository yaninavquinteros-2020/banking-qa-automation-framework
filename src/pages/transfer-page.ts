import type { Locator, Page } from '@playwright/test';

export class TransferPage {
  readonly from: Locator;
  readonly to: Locator;
  readonly amount: Locator;
  readonly memo: Locator;
  readonly submit: Locator;
  readonly success: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.from = page.getByLabel('From account');
    this.to = page.getByLabel('To account');
    this.amount = page.getByLabel('Amount (USD)');
    this.memo = page.getByLabel('Memo');
    this.submit = page.getByRole('button', { name: 'Transfer' });
    this.success = page.getByTestId('transfer-success');
    this.error = page.getByTestId('transfer-error');
  }

  async goto() {
    await this.page.goto('/transfer');
    // Wait until accounts are loaded (instead of a fixed sleep, the #1 cause of flaky tests).
    await this.from.locator('option').first().waitFor({ state: 'attached' });
  }

  async transfer(opts: { fromAccountId: number; toAccountId: number; amount: number | string; memo?: string }) {
    await this.from.selectOption(String(opts.fromAccountId));
    await this.to.selectOption(String(opts.toAccountId));
    await this.amount.fill(String(opts.amount));
    if (opts.memo) await this.memo.fill(opts.memo);
    await this.submit.click();
  }
}
