import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaClient } from '@prisma/client';
import { test, expect } from '@playwright/test';

function ensureDatabaseUrl() {
  if (process.env.DATABASE_URL) return;
  const candidates = [
    path.resolve(__dirname, '../.env.local'),
    path.resolve(__dirname, '../.env'),
    path.resolve(__dirname, '../../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const match = fs.readFileSync(file, 'utf8').match(/^DATABASE_URL=["']?(.+?)["']?$/m);
    if (match?.[1]) {
      process.env.DATABASE_URL = match[1];
      return;
    }
  }
}

test.describe('EcoTrack End-to-End Sustainability Lifecycle', () => {
  test('Public landing page, registration, onboarding, consumption tracking, alternatives, waste report, admin verification, partner collection & analytics', async ({
    page,
  }) => {
    // 1. Public Website
    await page.goto('/');
    await expect(page.getByText('Track Your Plastic. Transform Your Impact.')).toBeVisible();

    // 2. Register new user
    const uniqueEmail = `e2e.${Date.now()}@greenvalley.edu`;
    await page.goto('/register');
    await page.getByPlaceholder('Maya', { exact: true }).fill('Kiran');
    await page.getByPlaceholder('Sharma').fill('Verma');
    await page.getByPlaceholder('maya@institution.edu').fill(uniqueEmail);
    await page.getByPlaceholder(/At least 8 chars/i).fill('EcoTest!2026');
    await page.getByRole('button', { name: 'Register Account' }).click();

    // 3. Verify Email (auto-filled in dev; seed test token when NODE_ENV=production omits devVerificationToken)
    await page.waitForURL(/\/verify-email/);
    const tokenInput = page.getByPlaceholder('Paste verification token');
    if (!(await tokenInput.inputValue())) {
      ensureDatabaseUrl();
      const prisma = new PrismaClient();
      try {
        const rawToken = 'e2e-verify-token';
        const tokenHash = createHash('sha256').update(rawToken).digest('hex');
        await prisma.user.update({
          where: { email: uniqueEmail },
          data: { emailVerificationToken: tokenHash },
        });
        await tokenInput.fill(rawToken);
      } finally {
        await prisma.$disconnect();
      }
    }
    await page.getByRole('button', { name: 'Verify Email' }).click();
    await expect(page.getByRole('heading', { name: 'Email Verified' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue to Sign In' }).click();

    // 4. Login & Complete Onboarding
    await page.waitForURL(/\/login/);
    await page.getByPlaceholder('you@institution.edu').fill(uniqueEmail);
    await page.getByPlaceholder('••••••••').fill('EcoTest!2026');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await page.waitForURL(/\/onboarding/);
    await page.getByRole('button', { name: /Complete Setup/i }).click();
    await page.waitForURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: /Welcome back, Kiran/i })).toBeVisible();

    // 5. Record Plastic Consumption & Verify Dashboard updates
    await page.goto('/dashboard/tracker');
    await page.getByRole('button', { name: 'Save Entry' }).click();
    await expect(page.getByText('Consumption logged')).toBeVisible();

    await page.goto('/dashboard');
    await expect(page.getByText(/Items Consumed/i)).toBeVisible();

    // 6. Receive Recommendations & Adopt an Alternative
    await page.goto('/dashboard/alternatives');
    const adoptBtn = page.getByRole('button', { name: 'Mark as Adopted' }).first();
    await adoptBtn.click();
    await expect(page.getByText('Alternative adopted')).toBeVisible();

    // 7. Submit Waste Report
    await page.goto('/dashboard/report-waste');
    const uniqueReportDesc = `E2E Overflowing bottle bin ${Date.now()}`;
    await page.getByPlaceholder(/Describe the plastic waste/i).fill(uniqueReportDesc);
    // Offset coordinates across a ~10km span to avoid 35m duplicate-report collisions across runs
    const lat = (12.90 + Math.random() * 0.09).toFixed(5);
    const lng = (77.50 + Math.random() * 0.09).toFixed(5);
    await page.getByLabel('Latitude').fill(lat);
    await page.getByLabel('Longitude').fill(lng);
    await page.getByRole('button', { name: 'Submit Waste Report' }).click();
    await expect(page.getByText('Waste report submitted')).toBeVisible();

    // 8. Sign out & Login as Institution Admin to verify report and assign partner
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

    // 9. Login as Waste Partner and complete collection with evidence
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

    // 10. Admin verifies collection evidence & checks analytics
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.waitForURL(/\/login/);
    await page.getByRole('button', { name: /Institution Admin/i }).click();
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL(/\/admin\/dashboard/);

    await page.goto('/admin/collections');
    await page.getByRole('button', { name: 'Verify Collection Evidence' }).first().click();
    await expect(page.getByText(/Collection verified/i)).toBeVisible();

    await page.goto('/admin/dashboard');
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
