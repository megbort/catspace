import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('Sign Up dialog limits and validates its fields', async ({
    page,
  }) => {
    await page.goto('/home');
    const nav = page.getByRole('navigation', { name: 'main' });

    await nav.getByRole('button', { name: 'Sign Up' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Profile Name')).toHaveAttribute('maxlength', '100');
    await expect(dialog.getByLabel('Handle')).toHaveAttribute('maxlength', '50');

    await dialog.getByRole('button', { name: 'Next' }).click();
    const email = dialog.getByLabel('Email');
    await email.fill('not-an-email');
    await email.blur();
    await expect(
      dialog.getByText('The email address is invalid. Please enter a valid email.')
    ).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Sign Up', exact: true })).toBeDisabled();
  });

  test('Login with demo credentials authenticates and updates the nav', async ({
    page,
  }) => {
    await page.goto('/home');
    const nav = page.getByRole('navigation', { name: 'main' });

    await nav.getByRole('button', { name: 'Login' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The login form is pre-filled with a demo account for exactly this purpose.
    await expect(dialog.getByLabel('Email')).toHaveValue('demo3@example.com');

    await dialog.getByRole('button', { name: 'Login', exact: true }).click();

    await expect(dialog).not.toBeVisible();
    await expect(nav.getByRole('link', { name: 'Following' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'My Page' })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Login' })).toHaveCount(0);
  });

  test('Login shows validation errors and blocks submit', async ({ page }) => {
    await page.goto('/home');
    await page
      .getByRole('navigation', { name: 'main' })
      .getByRole('button', { name: 'Login' })
      .click();

    const dialog = page.getByRole('dialog');
    const email = dialog.getByLabel('Email');
    const loginButton = dialog.getByRole('button', { name: 'Login', exact: true });

    await email.fill('');
    await email.blur();
    await expect(dialog.getByText('This field is required.')).toBeVisible();
    await expect(loginButton).toBeDisabled();

    await email.fill('not-an-email');
    await expect(
      dialog.getByText('The email address is invalid. Please enter a valid email.')
    ).toBeVisible();
    await expect(loginButton).toBeDisabled();

    await email.fill('demo3@example.com');
    await expect(loginButton).toBeEnabled();
  });
});
