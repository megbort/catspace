import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

// Read-only on purpose: CI runs against live Firebase, so nothing here posts, saves, follows or favourites.
const imageFile = path.join(__dirname, '..', 'public', 'icons', 'icon-512.png');

const login = async (page: Page) => {
  await page.goto('/home');
  const nav = page.getByRole('navigation', { name: 'main' });
  await nav.getByRole('button', { name: 'Login' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(nav.getByRole('button', { name: 'Open account menu' })).toBeVisible();
};

const openMyPage = async (page: Page) => {
  await page.getByRole('navigation', { name: 'main' }).getByRole('link', { name: 'My Page' }).click();
  await expect(page).toHaveURL(/\/profile\/me$/);
  await expect(page.locator('#main app-skeleton')).toHaveCount(0, { timeout: 15000 });
};

test.describe('Logged-in user', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('sees the following feed and opens a post', async ({ page }) => {
    await expect(page).toHaveURL(/\/following$/);

    const feed = page.getByRole('list', { name: 'Posts from people you follow' });
    await expect(feed.locator('app-post-card').first()).toBeVisible({ timeout: 15000 });
    await expect(feed.locator('app-post-card').first()).toContainText(/\d+ Favorites/);

    const firstTitle = await feed.locator('app-post-card').first().locator('.subtitle-2').innerText();
    await feed.getByRole('button', { name: /view post/i }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: firstTitle })).toBeVisible();
    await expect(dialog.locator('app-favorite-toggle')).toContainText(/\d+ Favorites/);

    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).not.toBeVisible();
  });

  test('sees their own profile with owner actions', async ({ page }) => {
    await openMyPage(page);
    const main = page.locator('#main');

    await expect(main.getByRole('heading', { level: 1 })).not.toBeEmpty();
    await expect(main.getByRole('button', { name: 'New Post' })).toBeVisible();
    await expect(main.getByRole('button', { name: 'Edit Profile' })).toBeVisible();
    await expect(main.getByRole('button', { name: /Follow/ })).toHaveCount(0);
  });

  test('validates a new post and previews and removes an image without posting', async ({ page }) => {
    await openMyPage(page);
    await page.locator('#main').getByRole('button', { name: 'New Post' }).click();
    const dialog = page.getByRole('dialog');

    // Submit only before an image is chosen, so a broken check can never create a post.
    await expect(dialog.getByLabel('Post Title')).toHaveAttribute('maxlength', '200');
    await dialog.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(dialog.getByText('This field is required.')).toBeVisible();

    await dialog.locator('input[type="file"]').setInputFiles(imageFile);

    await expect(dialog.getByRole('button', { name: 'Zoom in' })).toBeEnabled();
    await expect(dialog.getByRole('button', { name: 'Zoom out' })).toBeDisabled();

    await dialog.getByRole('button', { name: 'Remove' }).click();
    await expect(dialog.getByRole('button', { name: 'Click to upload image' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).not.toBeVisible();
  });

  test('validates edit profile and previews a new avatar without saving', async ({ page }) => {
    await openMyPage(page);
    await page.locator('#main').getByRole('button', { name: 'Edit Profile' }).click();
    const dialog = page.getByRole('dialog');
    const name = dialog.getByLabel('Name', { exact: true });
    await expect(name).not.toHaveValue('');
    await expect(name).toHaveAttribute('maxlength', '100');

    await name.fill('K');
    await name.blur();
    await expect(dialog.getByText('Name must be at least 2 characters long.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();

    const avatar = dialog.getByRole('img', { name: 'Profile picture preview' });
    await expect(avatar).not.toHaveAttribute('src', /^data:/);

    await dialog.locator('input[type="file"]').setInputFiles(imageFile);

    await expect(avatar).toHaveAttribute('src', /^data:image\/png;base64,/);

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).not.toBeVisible();
  });

  test('logs out from the account menu', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'main' });
    await nav.getByRole('button', { name: 'Open account menu' }).click();

    await page.locator('app-user-sidenav').getByRole('button', { name: 'Logout' }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(nav.getByRole('button', { name: 'Login' })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Open account menu' })).toHaveCount(0);
  });
});
