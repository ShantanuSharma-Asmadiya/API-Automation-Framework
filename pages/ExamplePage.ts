import { Page, Locator } from '@playwright/test';

export class ExamplePage {
  readonly page: Page;
  readonly heading: Locator;
  readonly button: Locator;
  readonly input: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.locator('h1');
    this.button = page.locator('button[type="submit"]');
    this.input = page.locator('input[name="username"]');
  }

  async goto() {
    await this.page.goto('/');
  }

  async fillUsername(username: string) {
    await this.input.fill(username);
  }

  async clickSubmit() {
    await this.button.click();
  }

  async getHeadingText() {
    return await this.heading.textContent();
  }
}