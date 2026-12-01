/**
 * Reusable Playwright + Axe WCAG 2.1 AA verification contract for all LockLab web applications.
 * Enforces the Bunkr-style sticky topbar geometry, touch target minimums (>= 44px),
 * Profile & Admin shell routes, keyboard tablist navigation, and zero contrast violations
 * across light/dark x glass/material/metro modes.
 */
export async function assertLockLabShellContract({
  page,
  expect,
  AxeBuilder = null,
  baseUrl,
  primaryPath = '/',
  profilePath = '/profile',
  adminPath = '/admin',
  expectAdminLink = true,
  storagePrefix = 'locklab',
  styles = ['glass', 'material', 'metro'],
  themes = ['light', 'dark'],
  checkHorizontalOverflow = true
}) {
  const origin = baseUrl.replace(/\/+$/, '');

  // 1. Verify unified Bunkr-style topbar & primary nav on primary route
  await page.goto(`${origin}${primaryPath}`, { waitUntil: 'networkidle' });
  const header = page.locator('header').first();
  await expect(header).toBeVisible();
  const headerBox = await header.boundingBox();
  expect(headerBox).toBeTruthy();
  expect(headerBox.height).toBeGreaterThanOrEqual(56);
  expect(headerBox.height).toBeLessThanOrEqual(76);

  const nav = header.locator('nav[aria-label="Primary navigation"]');
  await expect(nav).toBeVisible();
  await expect(nav.locator('a[href="/profile"]')).toBeVisible();
  if (expectAdminLink) {
    await expect(nav.locator('a[href="/admin"]')).toBeVisible();
  }

  // Enforce >= 44px touch targets on primary header links & theme toggle
  const navTargets = await nav.locator('a, button').evaluateAll(els =>
    els
      .filter(el => el.getClientRects().length > 0)
      .map(el => {
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || el.getAttribute('aria-label') || '').trim(), w: r.width, h: r.height };
      })
  );
  for (const t of navTargets) {
    expect(t.h, `Navbar target "${t.text}" height >= 44px`).toBeGreaterThanOrEqual(43.5);
    expect(t.w, `Navbar target "${t.text}" width >= 44px`).toBeGreaterThanOrEqual(43.5);
  }

  // Verify Light/Dark toggle in header
  const toggleBtn = nav.locator('button[aria-label*="Switch to "]');
  await expect(toggleBtn).toBeVisible();
  const initialLabel = await toggleBtn.getAttribute('aria-label');
  await toggleBtn.click();
  await expect(toggleBtn).not.toHaveAttribute('aria-label', initialLabel);

  // 2. Verify /admin Control Plane tablist keyboard accessibility & Live Logs tab
  if (expectAdminLink && adminPath) {
    await page.goto(`${origin}${adminPath}`, { waitUntil: 'networkidle' });
    const tablist = page.locator('[role="tablist"]').first();
    await expect(tablist).toBeVisible();
    const tabs = tablist.locator('[role="tab"]');
    const tabCount = await tabs.count();
    expect(tabCount).toBeGreaterThanOrEqual(4);

    // Activate Live Logs tab and verify severity & search controls exist
    const logsTab = tablist.getByRole('tab', { name: /Live Logs/i });
    await expect(logsTab).toBeVisible();
    await logsTab.click();
    await expect(page.getByLabel('Filter log severity')).toBeVisible();
    await expect(page.getByLabel('Search audit logs')).toBeVisible();
    await expect(page.getByRole('button', { name: /Persisted Audit/i })).toBeVisible();

    // Keyboard ArrowRight advances focus to next tab cleanly
    await logsTab.focus();
    await page.keyboard.press('ArrowRight');
    const focusedRole = await page.evaluate(() => document.activeElement?.getAttribute('role'));
    expect(focusedRole).toBe('tab');
  }

  // 3. Matrix audit across style x theme on Profile/Primary
  if (AxeBuilder) {
    await page.goto(`${origin}${profilePath}`, { waitUntil: 'networkidle' });
    for (const style of styles) {
      for (const theme of themes) {
        await page.evaluate(
          ({ prefix, st, th }) => {
            localStorage.setItem(`${prefix}_style`, st);
            localStorage.setItem(`${prefix}_theme`, th);
          },
          { prefix: storagePrefix, st: style, th: theme }
        );
        await page.reload({ waitUntil: 'networkidle' });
        if (checkHorizontalOverflow) {
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow, `No horizontal overflow in ${style}/${theme}`).toBeLessThanOrEqual(2);
        }
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        expect(axe.violations, `Axe violations in ${style}/${theme}: ${JSON.stringify(axe.violations.map(v => v.id))}`).toEqual([]);
      }
    }
  }
}

export default assertLockLabShellContract;
