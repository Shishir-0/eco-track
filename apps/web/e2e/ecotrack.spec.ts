import { test, expect } from '@playwright/test';

test.describe('EcoTrack Full Authentication, RBAC & Sustainability E2E Suite', () => {
  test('Protected route redirect, registration, duplicate registration, invalid/valid login, refresh persistence, logout, RBAC, consumption CRUD, waste report, partner collection & Super Admin', async ({
    page,
  }) => {
    // 1. Protected page without login -> redirected to /login
    await page.goto('/dashboard');
    await page.waitForURL(/\/login/);

    await page.goto('/admin/dashboard');
    await page.waitForURL(/\/login/);

    // 2. Public Website
    await page.goto('/');
    await expect(page.getByText('Track Your Plastic. Transform Your Impact.')).toBeVisible();

    // 3. New user registration -> immediate authenticated onboarding when email provider is not configured
    const uniqueEmail = `e2e.${Date.now()}@greenvalley.edu`;
    await page.goto('/register');
    await page.getByPlaceholder('Maya', { exact: true }).fill('Kiran');
    await page.getByPlaceholder('Sharma').fill('Verma');
    await page.getByPlaceholder('maya@institution.edu').fill(uniqueEmail);
    await page.getByPlaceholder(/At least 8 chars/i).fill('EcoTest!2026');
    await page.getByRole('button', { name: 'Register Account' }).click();

    await page.waitForURL(/\/onboarding/);
    const instSelect = page.locator('#onboarding-institution');
    await expect(instSelect).toBeEnabled();
    await instSelect.focus();
    await expect(instSelect.locator('option')).not.toHaveCount(1);
    const secondValue = await instSelect.locator('option').nth(2).getAttribute('value');
    if (secondValue) {
      await instSelect.selectOption(secondValue);
      await expect(instSelect).toHaveValue(secondValue);
    }
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Kiran/i })).toBeVisible();

    // Verify no JWT stored in localStorage or sessionStorage
    const storageTokens = await page.evaluate(() => ({
      local: Object.keys(localStorage).filter((k) => k.toLowerCase().includes('token')),
      session: Object.keys(sessionStorage).filter((k) => k.toLowerCase().includes('token')),
    }));
    expect(storageTokens.local).toHaveLength(0);
    expect(storageTokens.session).toHaveLength(0);

    // 4. Page refresh -> session persists via HttpOnly cookie
    await page.reload();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Kiran/i })).toBeVisible();

    // 5. Role-based access control: USER cannot access /admin/dashboard or /api/v1/admin/dashboard
    await page.goto('/admin/dashboard');
    await page.waitForURL(/\/dashboard/);
    const adminApiRes = await page.evaluate(async () => {
      const r = await fetch('/api/v1/admin/dashboard', { credentials: 'include' });
      return r.status;
    });
    expect(adminApiRes).toBe(403);

    // 6. Logout -> session invalidated, protected route redirects to /login
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.goto('/dashboard');
    await page.waitForURL(/\/login/);

    // 7. Duplicate registration -> proper 409 error
    await page.goto('/register');
    await page.getByPlaceholder('Maya', { exact: true }).fill('Kiran');
    await page.getByPlaceholder('Sharma').fill('Verma');
    await page.getByPlaceholder('maya@institution.edu').fill(uniqueEmail);
    await page.getByPlaceholder(/At least 8 chars/i).fill('EcoTest!2026');
    await page.getByRole('button', { name: 'Register Account' }).click();
    await expect(page.getByText(/already exists/i)).toBeVisible();

    // 8. Invalid login rejected, then valid login succeeds
    await page.goto('/login');
    await page.getByPlaceholder('you@institution.edu').fill(uniqueEmail);
    await page.getByPlaceholder('••••••••').fill('WrongPass123');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();

    await page.getByPlaceholder('••••••••').fill('EcoTest!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/dashboard/);

    // 9. Consumption CRUD (Add, Edit, Delete)
    await page.goto('/dashboard/tracker');
    await page.getByPlaceholder(/Optional context/i).fill('E2E initial note');
    await page.getByRole('button', { name: 'Save Entry' }).click();
    await expect(page.getByText('Consumption logged')).toBeVisible();

    // Edit record
    await page.getByRole('button', { name: 'Edit record' }).first().click();
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('Record updated')).toBeVisible();

    // Delete record
    await page.getByRole('button', { name: 'Delete record' }).first().click();
    await page.getByRole('button', { name: 'Confirm Delete' }).click();
    await expect(page.getByText('Record deleted')).toBeVisible();

    // Re-add one entry for dashboard & recommendation checks
    await page.getByRole('button', { name: 'Save Entry' }).click();
    await expect(page.getByText('Consumption logged')).toBeVisible();
    await page.goto('/dashboard');
    await expect(page.getByText(/Items Consumed/i)).toBeVisible();

    // 10. Alternatives & Waste Report
    await page.goto('/dashboard/alternatives');
    await page.getByRole('button', { name: 'Mark as Adopted' }).first().click();
    await expect(page.getByText('Alternative adopted')).toBeVisible();

    await page.goto('/dashboard/report-waste');
    const uniqueReportDesc = `E2E Overflowing bottle bin ${Date.now()}`;
    await page.getByPlaceholder(/Describe the plastic waste/i).fill(uniqueReportDesc);
    const lat = (12.90 + Math.random() * 0.09).toFixed(5);
    const lng = (77.50 + Math.random() * 0.09).toFixed(5);
    await page.getByLabel('Latitude').fill(lat);
    await page.getByLabel('Longitude').fill(lng);
    await page.getByRole('button', { name: 'Submit Waste Report' }).click();
    await expect(page.getByText('Waste report submitted')).toBeVisible();

    // 11. Admin verifies report & dispatches partner
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.getByRole('button', { name: /Institution Admin/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto('/admin/reports');
    await expect(page.getByText(uniqueReportDesc)).toBeVisible();
    await page.getByRole('button', { name: 'Verify & Approve' }).first().click();
    await expect(page.getByText(/Report approved/i)).toBeVisible();

    await page.getByRole('button', { name: 'Assign Collection Partner' }).first().click();
    await page.getByRole('button', { name: 'Dispatch Assignment' }).click();
    await expect(page.getByText(/Collection partner assigned/i)).toBeVisible();

    // 12. Waste Partner accepts & submits collection evidence
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.getByRole('button', { name: /Waste Partner/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/partner\/dashboard/);

    await page.goto('/partner/assignments');
    const acceptBtn = page.getByRole('button', { name: 'Accept Assignment' }).first();
    await expect(acceptBtn).toBeVisible();
    await acceptBtn.click();
    await expect(page.getByText(/Assignment marked ACCEPTED/i)).toBeVisible();

    await page.goto('/partner/collections');
    await page.getByRole('button', { name: /Submit Collection Evidence|Update Evidence/i }).first().click();
    await page.getByRole('button', { name: 'Submit Evidence' }).click();
    await expect(page.getByText(/Collection evidence submitted/i)).toBeVisible();

    // 13. Admin verifies collection evidence & Super Admin accesses dashboard cleanly
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.getByRole('button', { name: /Institution Admin/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto('/admin/collections');
    await page.getByRole('button', { name: 'Verify Collection Evidence' }).first().click();
    await expect(page.getByText(/Collection verified/i)).toBeVisible();

    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.getByRole('button', { name: /Super Admin/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);
    await expect(page.getByText(/Verified Collected Waste/i)).toBeVisible();
  });

  test('Mobile responsiveness check across public and authenticated pages', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByText('Track Your Plastic. Transform Your Impact.')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(overflow).toBe(false);

    await page.goto('/login');
    await page.getByRole('button', { name: /Student/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Aarav/i })).toBeVisible();
    const dashOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(dashOverflow).toBe(false);
  });
});
