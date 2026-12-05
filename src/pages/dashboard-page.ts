import type { Locator, Page } from '@playwright/test';

export class DashboardPage {
  readonly welcome: Locator;
  readonly accountRows: Locator;
  readonly transferRows: Locator;
  readonly newTransferLink: Locator;
  readonly assistantLink: Locator;

  constructor(private readonly page: Page) {
    this.welcome = page.getByTestId('welcome');
    this.accountRows = page.getByTestId('account-row');
    this.transferRows = page.getByTestId('transfer-row');
    this.newTransferLink = page.getByRole('link', { name: 'New transfer' });
    this.assistantLink = page.getByRole('link', { name: 'Assistant' });
  }

  async goto() {
    await this.page.goto('/dashboard');
  }

  balanceOf(accountId: number): Locator {
    return this.page.locator(`[data-account-id="${accountId}"]`).getByTestId('account-balance');
  }
}
