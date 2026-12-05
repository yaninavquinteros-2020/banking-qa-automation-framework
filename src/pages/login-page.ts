import type { Locator, Page } from '@playwright/test';

// Page Object: encapsula CÓMO se interactúa con la pantalla.
// Los tests describen QUÉ hace el usuario. Si cambia el HTML, se toca solo este archivo.
export class LoginPage {
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.username = page.getByLabel('Usuario');
    this.password = page.getByLabel('Contraseña');
    this.submit = page.getByRole('button', { name: 'Entrar' });
    this.error = page.getByTestId('login-error');
  }

  async goto() {
    await this.page.goto('/login');
  }

  async login(username: string, password: string) {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }
}
