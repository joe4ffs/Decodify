import { test, expect, type Page } from '@playwright/test';
async function start(page: Page, number = 3) {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__DECODIFY__?.scene.isActive('Title'));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('LevelSelect'));
  await page.keyboard.press('u');
  await page.waitForTimeout(250);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('decodify.save.v1')!).unlocked),
  ).toHaveLength(4);
  expect(
    await page.evaluate(
      () => (window as any).__DECODIFY__.scene.getScene('LevelSelect').cards.length,
    ),
  ).toBe(4);
  if (number === 3)
    await page.screenshot({ path: 'submission/screenshots/build-level-select.png' });
  await page.keyboard.press(String(number));
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Game'));
  await page.waitForTimeout(150);
}
async function place(page: Page, x: number, y = 464) {
  await page.evaluate(
    ({ x, y }) => {
      const s = (window as any).__DECODIFY__.scene.getScene('Game');
      s.player.body.reset(x, y);
    },
    { x, y },
  );
  await page.waitForTimeout(100);
}

test('echo holds gate, freezes on pause, becomes a safe platform and expires', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await place(page, 336);
  await page.waitForTimeout(2700);
  await page.keyboard.press('e');
  await place(page, 430);
  await page.screenshot({ path: 'submission/screenshots/build-echo-replay.png' });
  expect(
    await page.evaluate(
      () => (window as any).__DECODIFY__.scene.getScene('Game').echo.gates[0].body.enable,
    ),
  ).toBe(false);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const before = await page.evaluate(
    () => (window as any).__DECODIFY__.scene.getScene('Game').echo.elapsed,
  );
  await page.waitForTimeout(450);
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').echo.elapsed),
  ).toBe(before);
  await page.keyboard.press('Escape');
  await expect
    .poll(() => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').echo.state))
    .toBe('block');
  await page.screenshot({ path: 'submission/screenshots/build-echo-block.png' });
  await place(page, 336, 390);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (window as any).__DECODIFY__.scene.getScene('Game');
        return Math.round(s.player.body.bottom);
      }),
    )
    .toBe(448);
  await expect
    .poll(() => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').echo.state))
    .toBe('ready');
  expect(errors).toEqual([]);
});

test('checkpoint respawn preserves coins, R clears checkpoint and echo', async ({ page }) => {
  await start(page);
  await place(page, 656);
  await place(page, 720);
  await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').killPlayer());
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Math.round((window as any).__DECODIFY__.scene.getScene('Game').player.x),
        ),
      { timeout: 10000 },
    )
    .toBe(656);
  expect(
    await page.evaluate(() =>
      (window as any).__DECODIFY__.scene
        .getScene('Game')
        .groups.coins.getChildren()
        .some((c: any) => c.getData('spawnKey') === '22,14'),
    ),
  ).toBe(false);
  await page.keyboard.press('r');
  await page.waitForTimeout(200);
  expect(
    await page.evaluate(() =>
      Math.round((window as any).__DECODIFY__.scene.getScene('Game').player.x),
    ),
  ).toBe(80);
  await place(page, 656);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Pause'));
  await page.keyboard.press('r');
  await expect.poll(() => page.evaluate(() => Math.round((window as any).__DECODIFY__.scene.getScene('Game').player.x))).toBe(80);
});

test('four-level goal progression reaches a distinct ending', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, 1);
  for (const id of ['1-1', '1-2', '2-1', '2-2']) {
    expect(
      await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').levelDef.id),
    ).toBe(id);
    await page.evaluate(() => {
      const s = (window as any).__DECODIFY__.scene.getScene('Game');
      s.player.body.reset(s.level.goal.x, s.level.goal.y - 30);
    });
    await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Result'));
    if (id !== '2-2') {
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Game'));
    }
  }
  expect(
    await page.evaluate(() =>
      (window as any).__DECODIFY__.scene
        .getScene('Result')
        .children.list.some((o: any) => o.text === 'TRACE COMPLETE'),
    ),
  ).toBe(true);
  await page.screenshot({ path: 'submission/screenshots/build-ending.png' });
  expect(errors).toEqual([]);
});

test('echo step clears the 128px wall using normal jump input', async ({ page }) => {
  await start(page);
  await place(page, 985);
  await page.waitForTimeout(2700);
  await page.keyboard.press('e');
  await expect
    .poll(() => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').echo.state))
    .toBe('block');
  await page.keyboard.down('Space');
  await page.waitForTimeout(650);
  await page.keyboard.up('Space');
  await expect
    .poll(() =>
      page.evaluate(() =>
        Math.round((window as any).__DECODIFY__.scene.getScene('Game').player.body.bottom),
      ),
    )
    .toBe(448);
  await page.keyboard.down('Space');
  await page.keyboard.down('ArrowRight');
  await expect
    .poll(() => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').player.x), {
      timeout: 3000,
    })
    .toBeGreaterThan(1130);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Space');
});
