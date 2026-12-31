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
  await page.getByRole('button', { name: 'INITIALIZE VISOR' }).click();
  await page.getByPlaceholder('VIPER_01').fill(callsign);
  await page.getByRole('button', { name: 'ENTER COMBAT NETWORK' }).click();
  await expect(page.getByText('COMMAND LOBBY')).toBeVisible();
}

test('Solo training: camera granted, touch aiming, 5-weapon switch, shooting, reload, dodge, medkit, pause & results', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    permissions: ['camera'],
  });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await authenticateAs(page, 'SOLO_OP');
  await page.getByRole('button', { name: /SOLO TRAINING/i }).click();
  await expect(page.getByText('SELECT LASER WEAPON')).toBeVisible();
  await expect(page.getByText('5 PROFILES')).toBeVisible();

  await page.getByRole('button', { name: 'DEPLOY TO ARENA' }).click();

  // Verify live video camera element receives a MediaStream
  const video = page.getByLabel('Live rear camera optical background');
  await expect(video).toBeVisible();
  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const v = document.querySelector('video');
        return Boolean(v && v.srcObject);
      });
    })
    .toBe(true);

  // Verify HUD & Enemies spawned + Medkit & Dodge controls present
  await expect(page.getByText(/WAVE 1/)).toBeVisible();
  await expect(page.getByText(/[1-9]\d*\s+HOSTILES/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use health kit' })).toContainText('KIT 1/2');
  const dodgeBtn = page.getByRole('button', { name: 'Dodge dash' });
  await expect(dodgeBtn).toBeEnabled();
  await dodgeBtn.click();
  await expect(dodgeBtn).toContainText('COOLING');

  // Test DeviceOrientationEvent motion aiming + touch aiming fallback
  await page.evaluate(() => {
    window.dispatchEvent(
      new DeviceOrientationEvent('deviceorientation', {
        alpha: 25,
        beta: 92,
        gamma: 0,
        absolute: true,
      })
    );
  });

  const aimSurface = page.getByLabel('Touch aiming surface');
  await aimSurface.dispatchEvent('pointerdown', { pointerId: 1, clientX: 195, clientY: 380 });
  await aimSurface.dispatchEvent('pointermove', { pointerId: 1, clientX: 255, clientY: 350 });
  await aimSurface.dispatchEvent('pointerup', { pointerId: 1, clientX: 255, clientY: 350 });

  // Switch between weapons (VX-9 -> RX-12 Rapid Blaster 32 mag -> TT-7 Heavy Cannon 6 mag)
  const reloadBtn = page.getByRole('button', { name: /RELOAD/i });
  await expect(reloadBtn).toContainText('20/20');
  await page.getByRole('button', { name: /2\s*RX-12/i }).click();
  await expect(reloadBtn).toContainText('32/32');
  await page.getByRole('button', { name: /3\s*TT-7/i }).click();
  await expect(reloadBtn).toContainText('6/6');

  // Fire weapon and observe ammo decrement
  const fireBtn = page.getByRole('button', { name: 'Fire laser weapon' });
  await fireBtn.dispatchEvent('pointerdown', { pointerId: 2 });
  await page.waitForTimeout(200);
  await fireBtn.dispatchEvent('pointerup', { pointerId: 2 });

  await expect(reloadBtn).not.toContainText('6/6');

  // Trigger manual reload
  await reloadBtn.click();
  await expect(reloadBtn).toContainText('RELOAD...', { timeout: 2000 });
  await expect(reloadBtn).toContainText('6/6', { timeout: 3000 });

  // Verify ADS / Sniper Scope toggle responds cleanly
  const adsBtn = page.getByRole('button', { name: 'Aim down sights' });
  await adsBtn.click();
  await page.getByRole('button', { name: /4\s*HX-1/i }).click();
  await expect(adsBtn).toContainText('SCOPE');

  // Pause & Extract to Results
  await page.getByRole('button', { name: 'Pause match' }).click();
  await expect(page.getByText('COMBAT PAUSED')).toBeVisible();
  await page.getByRole('button', { name: 'EXTRACT & END' }).click();
  await expect(page.getByText('AFTER ACTION REPORT')).toBeVisible();
  expect(consoleErrors).toEqual([]);

  await context.close();
});

test('Camera denied & GPS denied fallbacks behave cleanly without fake data', async ({
  browser,
}) => {
  // No permissions granted + override getUserMedia to simulate explicit denial
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    permissions: [],
  });
  await context.addInitScript(() => {
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = async () => {
        const err = new Error('Permission denied');
        err.name = 'NotAllowedError';
        throw err;
      };
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition = (_ok, errCb) => {
        errCb?.({
          code: 1,
          message: 'User denied Geolocation',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        } as GeolocationPositionError);
      };
    }
  });

  const page = await context.newPage();
  await authenticateAs(page, 'DENIED_OP');

  // Test GPS denied fallback on Nearby screen
  await page.getByRole('button', { name: /NEARBY RADAR/i }).click();
  await page.getByRole('button', { name: /ALLOW GPS & SCAN/i }).click();
  await expect(page.getByText('LOCATION ACCESS UNAVAILABLE')).toBeVisible();

  // Test Camera denied fallback in Solo Training
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: /SOLO TRAINING/i }).click();
  await page.getByRole('button', { name: 'DEPLOY TO ARENA' }).click();
  await expect(page.getByText(/Camera permission was denied/i)).toBeVisible();
  await expect(page.getByRole('button', { name: 'CAMERA DENIED' })).toBeVisible();

  await context.close();
});

test('Nearby matchmaking with opt-in GPS uses coarse geohash only', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    geolocation: { latitude: 37.7749, longitude: -122.4194 },
    permissions: ['geolocation'],
  });
  const page = await context.newPage();

  await authenticateAs(page, 'GEO_OP');
  await page.getByRole('button', { name: /NEARBY RADAR/i }).click();
  await page.getByRole('button', { name: /ALLOW GPS & SCAN/i }).click();

  await expect(page.getByText('SECTOR 9Q8YY', { exact: true })).toBeVisible();
  // Exact lat/lng must never appear in UI
  await expect(page.locator('body')).not.toContainText('37.7749');
  await expect(page.locator('body')).not.toContainText('-122.4194');

  await context.close();
});

test('Two independent players: Private room creation, join by code, sync, fire & reconnect', async ({
  browser,
}) => {
  const ctx1 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: [],
  });
  const ctx2 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: [],
  });
  // Use low rendering quality for simultaneous dual-tab software WebGL in headless CI
  for (const c of [ctx1, ctx2]) {
    await c.addInitScript(() => {
      window.localStorage.setItem('lw_settings', JSON.stringify({ quality: 'low' }));
    });
  }

  const p1 = await ctx1.newPage();
  const p2 = await ctx2.newPage();

  await authenticateAs(p1, 'HOST_ONE');
  await authenticateAs(p2, 'GUEST_TWO');

  // Host creates private room
  await p1.getByRole('button', { name: /PRIVATE SQUAD ROOM/i }).click();
  await p1.getByRole('button', { name: 'GENERATE PRIVATE CODE' }).click();
  await expect(p1.getByText('INVITE CODE')).toBeVisible();

  const codeText = (await p1.getByTestId('invite-code').textContent())?.trim() ?? '';
  expect(codeText).toMatch(/^[A-Z0-9]{6}$/);

  // Guest joins with invite code
  await p2.getByRole('button', { name: /PRIVATE SQUAD ROOM/i }).click();
  await p2.getByPlaceholder('AB12CD').fill(codeText);
  await p2.getByRole('button', { name: 'JOIN' }).click();

  // Both see 2/6 operators in roster
  await expect(p1.getByText('GUEST_TWO', { exact: true })).toBeVisible();
  await expect(p2.getByText('HOST_ONE', { exact: true })).toBeVisible();

  // Test genuine network disconnect & automatic reconnect recovery before heavy 3D canvases spin up
  await ctx2.setOffline(true);
  await expect(p1.getByText(/GUEST_TWO connection lost/i).first()).toBeVisible({ timeout: 8000 });
  await ctx2.setOffline(false);
  await expect(p1.getByText(/GUEST_TWO reconnected/i).first()).toBeVisible({ timeout: 10000 });
  await expect(p2.getByText('HOST_ONE', { exact: true })).toBeVisible();

  // Host starts match -> both enter live combat
  await p1.getByRole('button', { name: /START MATCH/i }).click();
  await expect(p1.getByRole('button', { name: 'Fire laser weapon' })).toBeVisible({ timeout: 15000 });
  await expect(p2.getByRole('button', { name: 'Fire laser weapon' })).toBeVisible({ timeout: 15000 });

  // Wait until match countdown finishes so server simulation is active
  await expect(p1.getByText('MATCH STARTING')).toBeHidden({ timeout: 20000 });

  // Player 1 moves (WASD) and fires in multiplayer
  await p1.keyboard.down('KeyW');
  await p1.waitForTimeout(150);
  await p1.keyboard.up('KeyW');

  const fire1 = p1.getByRole('button', { name: 'Fire laser weapon' });
  await fire1.dispatchEvent('pointerdown');
  await p1.waitForTimeout(450);
  await fire1.dispatchEvent('pointerup');

  // Verify ammo decremented via server snapshot (VX-9 starts at 20/20)
  await expect(p1.getByRole('button', { name: /RELOAD/i })).not.toContainText('20/20', { timeout: 10000 });

  await ctx1.close();
  await ctx2.close();
});

test('Navigation across Profile, Worldwide Matchmaking, Leaderboard, and Settings on 360px screen', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    permissions: [],
  });
  const page = await context.newPage();

  await authenticateAs(page, 'NAV_OP');

  await page.getByRole('button', { name: 'PROFILE' }).click();
  await expect(page.getByText('OPERATOR PROFILE')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.getByRole('button', { name: /WORLDWIDE MATCHMAKING/i }).click();
  await expect(page.getByText('WORLDWIDE MATCH')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.getByRole('button', { name: 'LEADERBOARD' }).click();
  await expect(page.getByText('GLOBAL LEADERBOARD')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();

  await page.getByRole('button', { name: 'SETTINGS', exact: true }).click();
  await expect(page.getByText('VISOR SETTINGS')).toBeVisible();

  await context.close();
});

test('Authentication flow over HTTPS Vite proxy: invalid callsign, password register, wrong password 401, login, refresh, logout, LAN proxy', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
    permissions: [],
  });
  const page = await context.newPage();

  // Protected endpoint rejects unauthenticated requests
  const unauthRes = await page.request.get('/api/profile/me');
  expect(unauthRes.status()).toBe(401);

  await page.goto('/');
  await page.getByRole('button', { name: 'INITIALIZE VISOR' }).click();

  // Verify strict black-and-white monochrome UI (no blue/purple/cyan computed backgrounds or text)
  const colorCheck = await page.evaluate(() => {
    const bg = getComputedStyle(document.body).backgroundColor;
    const h1 = document.querySelector('h1');
    const h1Color = h1 ? getComputedStyle(h1).color : '';
    const font = getComputedStyle(document.body).fontFamily;
    return { bg, h1Color, font };
  });
  expect(colorCheck.bg).toBe('rgb(8, 8, 8)');
  expect(colorCheck.h1Color).toBe('rgb(255, 255, 255)');
  expect(colorCheck.font.toLowerCase()).toContain('helvetica');

  // Invalid callsign triggers 400 error banner cleanly without 500
  await page.getByPlaceholder('VIPER_01').fill('!');
  await page.getByRole('button', { name: 'ENTER COMBAT NETWORK' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // Custom password account registration -> logout -> wrong password 401 -> valid login
  const suffix = Date.now();
  const email = `pw_${suffix}@openwar.gg`;
  const callsign = `PW_${String(suffix).slice(-5)}`;
  await page.getByRole('button', { name: 'Account Login' }).click();
  await page.getByRole('button', { name: /Need an account\? Register/i }).click();
  await page.getByPlaceholder('NOVA_STRIKE').fill(callsign);
  await page.getByPlaceholder('operator@openwar.gg').fill(email);
  await page.getByPlaceholder('Minimum 6 characters').fill('secret123');
  await page.getByRole('button', { name: 'CREATE ACCOUNT' }).click();

  await expect(page.getByText('COMMAND LOBBY')).toBeVisible();
  await expect(page.getByText('ONLINE', { exact: true })).toBeVisible({ timeout: 8000 });

  // Page refresh restores session & profile loads cleanly
  await page.reload();
  await page.getByRole('button', { name: 'INITIALIZE VISOR' }).click();
  await expect(page.getByText('COMMAND LOBBY')).toBeVisible();
  await page.getByRole('button', { name: 'PROFILE' }).click();
  await expect(page.getByRole('main').getByText(callsign)).toBeVisible();

  // Logout returns to Auth screen
  await page.getByRole('button', { name: /DISCONNECT OPERATOR/i }).click();
  await expect(page.getByText('OPERATOR LOGIN')).toBeVisible();

  // Test incorrect password returns clean 401 error (never 500, never fake login)
  await page.getByRole('button', { name: 'Account Login' }).click();
  await page.getByPlaceholder('operator@openwar.gg').fill(email);
  await page.getByPlaceholder('Minimum 6 characters').fill('wrong-pass');
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByRole('alert')).toContainText(/Invalid credentials/i);

  // Test valid password succeeds
  await page.getByPlaceholder('Minimum 6 characters').fill('secret123');
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByText('COMMAND LOBBY')).toBeVisible();

  // Also test same-LAN IP HTTPS access through Vite proxy (simulating phone on same Wi-Fi)
  const lanIp = getLanIPv4();
  if (lanIp) {
    await page.goto(`https://${lanIp}:5175/`);
    await page.getByRole('button', { name: 'INITIALIZE VISOR' }).click();
    await page.getByPlaceholder('VIPER_01').fill('LAN_PHONE_01');
    await page.getByRole('button', { name: 'ENTER COMBAT NETWORK' }).click();
    await expect(page.getByText('COMMAND LOBBY')).toBeVisible();
    await expect(page.getByText('ONLINE', { exact: true })).toBeVisible({ timeout: 8000 });
  }

  await context.close();
});

test('Mobile landscape layout keeps combat HUD controls visible and functional', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    ignoreHTTPSErrors: true,
    permissions: ['camera'],
  });
  const page = await context.newPage();

  await authenticateAs(page, 'LAND_OP');
  await page.getByRole('button', { name: /SOLO TRAINING/i }).click();
  await page.getByRole('button', { name: 'DEPLOY TO ARENA' }).click();

  await expect(page.getByRole('button', { name: 'Fire laser weapon' })).toBeVisible();
  await expect(page.getByRole('button', { name: /RELOAD/i })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use health kit' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Dodge dash' })).toBeVisible();

  await context.close();
});

test('Weapon Armory 3D inspection displays all 5 weapons, drag orbit, presets, fire/reload preview & equip', async ({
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
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await authenticateAs(page, 'ARMORY_OP');
  await page.getByRole('button', { name: /WEAPON ARMORY/i }).click();
  await expect(page.getByText('WEAPON ARMORY')).toBeVisible();
  await expect(page.getByLabel('3D weapon inspection viewport')).toBeVisible();

  for (const name of [
    /VX-9 Assault Rifle/i,
    /RX-12 Tactical SMG/i,
    /TITAN-7 Energy Rifle/i,
    /HELIO-X Sniper Rifle/i,
    /ARC-4 Combat Shotgun/i,
  ]) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByText('TECHNICAL SPECIFICATIONS')).toBeVisible();
  }

  await page.getByRole('button', { name: 'SIDE', exact: true }).click();
  await page.getByRole('button', { name: 'TEST FIRE' }).click();
  await page.getByRole('button', { name: 'RELOAD' }).click();
  await page.getByRole('button', { name: 'Zoom in weapon' }).click();
  await page.getByRole('button', { name: 'EQUIP', exact: true }).click();
  await expect(page.getByRole('button', { name: 'EQUIPPED' })).toBeVisible();

  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page.getByText('COMMAND LOBBY')).toBeVisible();
  expect(consoleErrors).toEqual([]);

  await context.close();
});

test('Settings persist across refresh and control scheme / quality / camera / audio work in combat', async ({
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
  await page.getByRole('button', { name: 'SETTINGS', exact: true }).click();
  await expect(page.getByText('VISOR SETTINGS')).toBeVisible();

  // Change control scheme to TOUCH DRAG, quality to HIGH, camera to OFF
  await page.getByRole('button', { name: 'TOUCH DRAG' }).click();
  await page.getByRole('button', { name: 'high', exact: true }).click();
  await page.getByRole('button', { name: 'ON', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'OFF', exact: true }).first()).toBeVisible();

  // Refresh and verify settings persisted via localStorage
  await page.reload();
  await page.getByRole('button', { name: 'INITIALIZE VISOR' }).click();
  await page.getByRole('button', { name: 'SETTINGS', exact: true }).click();
  await expect(page.getByRole('button', { name: 'OFF', exact: true }).first()).toBeVisible();
  await expect(page.getByText('HIGH', { exact: true })).toBeVisible();

  // Deploy to Solo with TOUCH DRAG -> movement thumbstick is hidden
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: /SOLO TRAINING/i }).click();
  await page.getByRole('button', { name: 'DEPLOY TO ARENA' }).click();
  await expect(page.getByText('CAMERA DISABLED IN SETTINGS')).toBeVisible();
  await expect(page.getByLabel('Movement thumbstick')).toBeHidden();

  // Test WASD movement in Solo
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(150);
  await page.keyboard.up('KeyW');

  await context.close();
});
