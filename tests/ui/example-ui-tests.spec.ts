import { test, expect } from '@playwright/test';
import { ExamplePage } from '../../pages/ExamplePage';

test.describe('UI Tests', () => {
  test('should load the homepage', async ({ page }) => {
    const examplePage = new ExamplePage(page);

    await examplePage.goto();

    await expect(examplePage.heading).toBeVisible();
    const headingText = await examplePage.getHeadingText();
    expect(headingText).toContain('Welcome');
  });

  test('should allow user input and submission', async ({ page }) => {
    const examplePage = new ExamplePage(page);

    await examplePage.goto();

    await examplePage.fillUsername('testuser');
    await examplePage.clickSubmit();

    // Add assertions based on expected behavior after submission
    // For example:
    // await expect(page.locator('.success-message')).toBeVisible();
  });

  test('should handle form validation', async ({ page }) => {
    const examplePage = new ExamplePage(page);

    await examplePage.goto();

    // Try to submit without filling required fields
    await examplePage.clickSubmit();

    // Check for validation error
    await expect(page.locator('.error-message')).toBeVisible();
  });
});