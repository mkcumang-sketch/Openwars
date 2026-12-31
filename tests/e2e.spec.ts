import os from 'node:os';
import { expect, test } from '@playwright/test';

function getLanIPv4(): string | null {
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const addr of list ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        return addr.address;
      }
    }
  }
  return null;
}

async function authenticateAs(page: import('@playwright/test').Page, callsign: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByPlaceholder('VIPER_01').fill(callsign);
  await page.getByRole('button', { name: 'START PLAYING' }).click();
  await expect(page.getByRole('heading', { name: 'DRONE INVASION' })).toBeVisible();
}

test('Solo flow: all 6 environments, decluttered HUD (Enemy: X/Y), fire, reload, pause & Match Summary', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await authenticateAs(page, 'SOLO_OP');
  await page.getByRole('button', { name: 'Play Solo' }).click();
  await expect(page.getByText('Choose Environment')).toBeVisible();

  for (const envName of [
    'Living Room',
    'Modern Office',
    'Industrial Warehouse',
    'Master Bedroom',
    'Modern Kitchen',
    'Tactical Arena',
  ]) {
    await expect(page.getByRole('button', { name: new RegExp(envName, 'i') })).toBeVisible();
  }

  for (const waveLabel of ['Wave 1', 'Wave 2', 'Wave 3', 'Wave 5']) {
    await expect(page.getByRole('button', { name: new RegExp(waveLabel, 'i') })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: /Endless Scaling/i })).toBeVisible();

  await page.getByRole('button', { name: /Master Bedroom/i }).click();
  await page.getByRole('button', { name: /Wave 1/i }).click();
  await page.getByRole('button', { name: 'Start Game' }).click();

  // Decluttered HUD check
  await expect(page.getByText('Enemy: 5/5')).toBeVisible({ timeout: 10000 });
  const reloadBtn = page.getByRole('button', { name: 'Reload weapon' });
  await expect(reloadBtn).toContainText('20/20');

  // Fire with Space and verify ammo decrements
  await page.keyboard.down('Space');
  await page.waitForTimeout(260);
  await page.keyboard.up('Space');
  await expect(reloadBtn).not.toContainText('20/20');

  // Reload with R and verify mag refills
  await page.keyboard.press('KeyR');
  await expect(reloadBtn).toContainText('20/20', { timeout: 3000 });

  // Pause & Finish & See Score -> Match Summary
  await page.getByRole('button', { name: 'Pause match' }).click();
  await expect(page.getByText('Game Paused')).toBeVisible();
  await page.getByRole('button', { name: 'Finish & See Score' }).click();
  await expect(page.getByText('Match Summary')).toBeVisible();
  await expect(page.getByText('SOLO_OP')).toBeVisible();
  expect(consoleErrors).toEqual([]);

  await context.close();
});

test('Drone Database, Rewards (idempotent daily claim), Weapon Upgrades persistence & Credits/Privacy', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const page = await context.newPage();

  await authenticateAs(page, 'PROG_OP');

  // Drone Database shows all 6 drones
  await page.getByRole('button', { name: 'Drone Database' }).click();
  for (const drone of [
    'Scout Drone 96',
    'Heavy Attack Drone',
    'Kamikaze Drone',
    'Sniper Drone',
    'Swarm Drone',
    'Sphere Boss 01',
  ]) {
    await expect(page.getByText(drone)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Go back' }).click();

  // Daily Reward is idempotent per calendar day
  await page.getByRole('button', { name: 'Rewards' }).click();
  await expect(page.getByText('Rewards & Achievements')).toBeVisible();
  const claimDaily = page.getByRole('button', { name: 'Claim Daily' });
  await claimDaily.click();
  await expect(page.getByRole('button', { name: 'Claimed Today' })).toBeDisabled();
  await page.getByRole('button', { name: 'Go back' }).click();

  // Weapon Upgrade deducts credits and persists across reload
  await page.getByRole('button', { name: 'Weapons & Upgrades' }).click();
  await expect(page.getByText('Weapon Upgrades')).toBeVisible();
  await page.getByRole('button', { name: '120' }).first().click();
  await expect(page.getByText('T1/5')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.reload();
  await page.getByRole('button', { name: 'Start Game' }).click();
  await expect(page.getByText(/230 Credits/)).toBeVisible();

  // Credits & Privacy screen accessible from lobby footer
  await page.getByRole('button', { name: 'Credits & Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Credits & Privacy' })).toBeVisible();
  await expect(page.getByText(/Local Progression/i)).toBeVisible();

  await context.close();
});

test('Settings persist across refresh and camera-off fallback is shown cleanly', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const page = await context.newPage();

  await authenticateAs(page, 'SET_OP');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Controls & Settings' })).toBeVisible();

  await page.getByRole('button', { name: 'Touch Drag' }).click();
  await page.getByRole('button', { name: 'high', exact: true }).click();

  await page.reload();
  await page.getByRole('button', { name: 'Start Game' }).click();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByText('HIGH', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Play Solo' }).click();
  await page.getByRole('button', { name: 'Start Game' }).click();
  await expect(page.getByText('Camera is off in Controls')).toBeVisible();
  await expect(page.getByLabel('Movement thumbstick')).toBeHidden();

  await context.close();
});

test('Authentication flow: olive/amber palette, invalid callsign 400, password register/login/401, LAN proxy', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const page = await context.newPage();

  const unauthRes = await page.request.get('/api/profile/me');
  expect(unauthRes.status()).toBe(401);

  await page.goto('/');
  await page.getByRole('button', { name: 'Start Game' }).click();

  // Olive/charcoal background check (not old flat monochrome rgb(8,8,8))
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).not.toBe('rgb(8, 8, 8)');

  await page.getByPlaceholder('VIPER_01').fill('!');
  await page.getByRole('button', { name: 'START PLAYING' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  const suffix = Date.now();
  const email = `pw_${suffix}@droneinvasion.gg`;
  const callsign = `PW_${String(suffix).slice(-5)}`;
  await page.getByRole('button', { name: 'Account Login' }).click();
  await page.getByRole('button', { name: /Need an account\? Register/i }).click();
  await page.getByPlaceholder('NOVA_STRIKE').fill(callsign);
  await page.getByPlaceholder('operator@openwar.gg').fill(email);
  await page.getByPlaceholder('Minimum 6 characters').fill('secret123');
  await page.getByRole('button', { name: 'CREATE ACCOUNT' }).click();
  await expect(page.getByRole('heading', { name: 'DRONE INVASION' })).toBeVisible();

  await page.getByRole('button', { name: 'Statistics' }).click();
  await expect(page.getByRole('main').getByText(callsign)).toBeVisible();
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();

  await page.getByRole('button', { name: 'Account Login' }).click();
  await page.getByPlaceholder('operator@openwar.gg').fill(email);
  await page.getByPlaceholder('Minimum 6 characters').fill('wrong-pass');
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByRole('alert')).toContainText(/Invalid credentials/i);

  await page.getByPlaceholder('Minimum 6 characters').fill('secret123');
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByRole('heading', { name: 'DRONE INVASION' })).toBeVisible();

  const lanIp = getLanIPv4();
  if (lanIp) {
    await page.goto(`https://${lanIp}:5173/`);
    await page.getByRole('button', { name: 'Start Game' }).click();
    await page.getByPlaceholder('VIPER_01').fill('LAN_PHONE_01');
    await page.getByRole('button', { name: 'START PLAYING' }).click();
    await expect(page.getByRole('heading', { name: 'DRONE INVASION' })).toBeVisible();
  }

  await context.close();
});

test('Two independent players: Private room creation, join by code & lobby roster sync', async ({
  browser,
}) => {
  const ctx1 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const ctx2 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });

  const p1 = await ctx1.newPage();
  const p2 = await ctx2.newPage();

  await authenticateAs(p1, 'HOST_ONE');
  await authenticateAs(p2, 'GUEST_TWO');

  await p1.getByRole('button', { name: /Multiplayer & Private Rooms/i }).click();
  await p1.getByRole('button', { name: 'GENERATE PRIVATE CODE' }).click();
  await expect(p1.getByText('INVITE CODE')).toBeVisible();

  const codeText = (await p1.getByTestId('invite-code').textContent())?.trim() ?? '';
  expect(codeText).toMatch(/^[A-Z0-9]{6}$/);

  await p2.getByRole('button', { name: /Multiplayer & Private Rooms/i }).click();
  await p2.getByPlaceholder('AB12CD').fill(codeText);
  await p2.getByRole('button', { name: 'JOIN' }).click();

  await expect(p1.getByText('GUEST_TWO', { exact: true })).toBeVisible();
  await expect(p2.getByText('HOST_ONE', { exact: true })).toBeVisible();

  await ctx1.close();
  await ctx2.close();
});
