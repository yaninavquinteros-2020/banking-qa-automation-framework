import type { Locator, Page } from '@playwright/test';

export class TransferPage {
  readonly from: Locator;
  readonly to: Locator;
  readonly amount: Locator;
  readonly description: Locator;
  readonly submit: Locator;
  readonly success: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.from = page.getByLabel('Cuenta origen');
    this.to = page.getByLabel('Cuenta destino');
    this.amount = page.getByLabel('Importe (EUR)');
    this.description = page.getByLabel('Concepto');
    this.submit = page.getByRole('button', { name: 'Transferir' });
    this.success = page.getByTestId('transfer-success');
    this.error = page.getByTestId('transfer-error');
  }

  async goto() {
    await this.page.goto('/transfer');
    // Espera a que las cuentas estén cargadas (en vez de un sleep fijo, que es la causa nº1 de flaky tests).
    await this.from.locator('option').first().waitFor({ state: 'attached' });
  }

  async transfer(opts: { fromAccountId: number; toAccountId: number; amount: number | string; description?: string }) {
    await this.from.selectOption(String(opts.fromAccountId));
    await this.to.selectOption(String(opts.toAccountId));
    await this.amount.fill(String(opts.amount));
    if (opts.description) await this.description.fill(opts.description);
    await this.submit.click();
  }
}
