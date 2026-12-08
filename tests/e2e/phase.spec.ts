import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end test of the Corrupted Signal mechanics in the built game:
 * Cipher Phase collisions, refused flips, checkpoint respawn, restart, and the
 * Decoder with no AI configured (no network request, no console error).
 */

const TILE = 32;

/* eslint-disable @typescript-eslint/no-explicit-any */
function game(page: Page) {
  return {
    eval: <T>(fn: (g: any, hud: any) => T) =>
      page.evaluate(`(${fn.toString()})(
        window.__DECODIFY__.scene.getScene('Game'),
        window.__DECODIFY__.scene.getScene('Hud'))`) as Promise<T>,
  };
}

async function startLevel(page: Page, levelId: string): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__DECODIFY__?.isBooted);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.evaluate((id) => {
    (window as any).__DECODIFY__.scene.getScene('LevelSelect').scene.start('Game', { levelId: id });
  }, levelId);
  await page.waitForTimeout(700);
}

/**
 * Wait for a condition in game state. Headless Chromium renders slowly and
 * Phaser caps each frame's step, so game time lags wall-clock time: never
 * assert after a fixed delay when a condition can be awaited.
 */
async function until(page: Page, condition: string, timeout = 10_000): Promise<void> {
  await page.waitForFunction(
    `(() => { const s = window.__DECODIFY__.scene.getScene('Game'); const hud = window.__DECODIFY__.scene.getScene('Hud'); return ${condition}; })()`,
    null,
    { timeout, polling: 50 },
  );
}

test('Cipher Phase, checkpoint respawn, restart and offline Decoder in 2-1', async ({ page }) => {
  const errors: string[] = [];
  const aiRequests: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('request', (r) => {
    if (r.url().includes('/llm')) aiRequests.push(r.url());
  });

  await startLevel(page, '2-1');
  const g = game(page);
  expect(await g.eval((s) => s.phase.phase)).toBe('signal');

  // 1. The cyan SIGNAL wall at tiles 12-13 blocks the player in SIGNAL phase.
  await page.keyboard.down('ArrowRight');
  await until(page, 's.player.body.blocked.right');
  await page.keyboard.up('ArrowRight');
  expect(await g.eval((s) => s.player.x)).toBeLessThan(12 * TILE);

  // 2. Flip to NOISE: the wall is no longer solid, so the player walks through.
  await page.keyboard.press('x');
  await page.waitForTimeout(200);
  expect(await g.eval((s) => s.phase.phase)).toBe('noise');
  await page.keyboard.down('ArrowRight');
  await until(page, `s.player.x > ${14 * TILE}`);
  await page.keyboard.up('ArrowRight');

  // 3. A flip that would materialise the wall inside the player is refused.
  await g.eval((s) => s.player.body.reset(12 * 32 + 32, 14 * 32 + 16));
  await page.waitForTimeout(300);
  await page.keyboard.press('x');
  await page.waitForTimeout(200);
  expect(await g.eval((s) => s.phase.phase)).toBe('noise');

  // 4. Touch the checkpoint, die, and respawn there with the death counted.
  const cp = await g.eval((s) => {
    const c = s.groups.checkpoints.getChildren()[0];
    return { x: c.x, y: c.y };
  });
  await g.eval((s) =>
    s.player.body.reset(
      s.groups.checkpoints.getChildren()[0].x,
      s.groups.checkpoints.getChildren()[0].y - 8,
    ),
  );
  await until(page, 'hud.toast.text.includes("Relay")');
  await g.eval((s) => s.killPlayer('none'));
  await until(
    page,
    '!!s.player && !s.dying && s.player.body.enable && hud.deathsText.text.includes("1")',
  );
  const respawn = await g.eval((s) => ({ x: s.player.x, y: s.player.y }));
  expect(Math.abs(respawn.x - cp.x)).toBeLessThan(TILE * 1.5);
  expect(Math.abs(respawn.y - cp.y)).toBeLessThan(TILE * 1.5);
  expect(await g.eval((_s, hud) => hud.deathsText.text)).toContain('1');

  // 5. R restarts the level fresh: start phase, spawn, no freeze.
  await page.keyboard.press('r');
  await until(page, `!!s.player && s.player.x < ${6 * TILE} && s.phase.phase === 'signal'`);
  await page.keyboard.down('ArrowRight');
  await until(page, `s.player.x > ${5 * TILE}`);
  await page.keyboard.up('ArrowRight');

  // 6. With no AI configured, the Decoder still talks and nothing hits the network.
  expect(await g.eval((s) => s.groups.npcs.getChildren().length)).toBeGreaterThan(0);
  expect(await g.eval((_s, hud) => hud.aiText.text)).toBe('AI ○ built-in');
  expect(aiRequests).toEqual([]);
  expect(errors).toEqual([]);
});
