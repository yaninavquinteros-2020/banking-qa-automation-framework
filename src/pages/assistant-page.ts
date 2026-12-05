import type { Locator, Page } from '@playwright/test';

export class AssistantPage {
  readonly input: Locator;
  readonly send: Locator;
  readonly userMessages: Locator;
  readonly botMessages: Locator;

  constructor(private readonly page: Page) {
    this.input = page.getByLabel('Your question');
    this.send = page.getByRole('button', { name: 'Send' });
    this.userMessages = page.getByTestId('chat-user-msg');
    this.botMessages = page.getByTestId('chat-bot-msg');
  }

  async goto() {
    await this.page.goto('/assistant');
  }

  async ask(question: string) {
    await this.input.fill(question);
    await this.send.click();
  }
}
