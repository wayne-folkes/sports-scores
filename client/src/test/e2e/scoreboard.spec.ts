import { test, expect, type Page } from '@playwright/test';

const team = (name: string, abbreviation: string) => ({
  name, shortName: name, id: abbreviation, abbreviation, logo: '', record: '',
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/summary/**', route => route.fulfill({ status: 404 }));
});

async function openBoard(page: Page, empty = false, onNba = () => 120, status = () => 'live') {
  const nba = {
    id: '1', status: 'live', statusDetail: '1:11 - 4th', awayScore: 120, homeScore: 112,
    awayTeam: team('Hawks', 'ATL'), homeTeam: team('Nuggets', 'DEN'),
  };
  const mlb = {
    id: '1', status: 'final', statusDetail: 'Final', awayScore: 3, homeScore: 2,
    awayTeam: team('Guardians', 'CLE'), homeTeam: team('Yankees', 'NYY'),
  };
  await page.route('**/api/teams/**', route => route.fulfill({ json: { teams: [] } }));
  await page.route('**/api/scores/**', route => route.fulfill({
    json: { games: empty ? [] : [route.request().url().endsWith('nba') ? { ...nba, awayScore: onNba(), status: status() } : mlb] },
  }));
  await page.goto('/');
  if (!empty) await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('button', { name: 'Open 3D scoreboard' }).click();
  const board = page.getByRole('dialog', { name: '3D scoreboard' });
  await expect(board).toBeVisible();
  return board;
}

test('scoreboard rotates across leagues, pauses, filters and returns to the dashboard', async ({ page }) => {
  await page.clock.install();
  const board = await openBoard(page);
  const face = board.locator('.arena-rotor > .arena-face');
  await expect(face).toContainText('Hawks');
  await expect(face).toContainText('120');
  await board.getByLabel('Rotation speed').selectOption('5');
  await page.clock.fastForward(5100);
  await expect(face).toContainText('Guardians');
  await board.getByLabel('Pause rotation').click();
  await page.clock.fastForward(12000);
  await expect(face).toContainText('Guardians');
  await board.getByLabel('Previous game').click();
  await expect(face).toContainText('Nuggets');
  await page.keyboard.press('ArrowRight');
  await expect(face).toContainText('Yankees');
  await board.getByLabel('Live only').click();
  await expect(face).toContainText('Hawks');
  await expect(board.getByLabel('Next game')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(board).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editorial' })).toHaveAttribute('aria-pressed', 'true');
});

test('empty scoreboard remains dismissible', async ({ page }) => {
  const board = await openBoard(page, true);
  await expect(board).toContainText('No games today');
  await board.getByLabel('Close scoreboard').click();
  await expect(board).toHaveCount(0);
});

test('scoreboard fills the viewport even when native fullscreen is declined', async ({ page, isMobile }) => {
  const board = await openBoard(page);
  if (!isMobile) {
    await board.getByLabel('Enter fullscreen').click();
    const exit = board.getByLabel('Exit fullscreen');
    const fallback = board.getByText('Fullscreen unavailable. Using the browser window.');
    await expect(exit.or(fallback)).toBeVisible();
    if (await exit.isVisible()) {
      await exit.click();
      await expect(board.getByLabel('Enter fullscreen')).toBeVisible();
    }
  }
  await expect(board.getByLabel('Next game')).toBeInViewport({ ratio: 1 });
  await expect(board.getByLabel('Close scoreboard')).toBeInViewport({ ratio: 1 });
  const bounds = await board.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
  expect(bounds).toEqual([0, 0]);
});

test('fullscreen lifecycle targets the board and exits when closed', async ({ page }) => {
  // Headless browsers may reject native fullscreen even with a user gesture.
  await page.addInitScript(() => {
    const state: { active: Element | null } = { active: null };
    Object.defineProperties(document, {
      fullscreenElement: { get: () => state.active },
      fullscreenEnabled: { value: true },
    });
    Element.prototype.requestFullscreen = async function () {
      state.active = this;
      document.dispatchEvent(new Event('fullscreenchange'));
    };
    document.exitFullscreen = async () => {
      state.active = null;
      document.dispatchEvent(new Event('fullscreenchange'));
    };
  });
  const board = await openBoard(page);
  await board.getByLabel('Enter fullscreen').click();
  await expect(board.getByLabel('Exit fullscreen')).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement?.className)).toBe('scoreboard');
  await board.getByLabel('Exit fullscreen').click();
  await board.getByLabel('Enter fullscreen').click();
  await board.getByLabel('Close scoreboard').click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
});

test('a paused game gets fresh scores from the dashboard without extra requests', async ({ page }) => {
  let calls = 0;
  await page.clock.install();
  const board = await openBoard(page, false, () => 119 + ++calls);
  await board.getByLabel('Pause rotation').click();
  await expect(board.locator('.arena-face')).toContainText('120');
  await page.clock.fastForward(31000);
  await expect(board.locator('.arena-face')).toContainText('121');
  await expect(board.locator('.arena-turn')).toHaveCount(0);
  expect(calls).toBe(2);
});

test('landscape ticker follows the active league, respects motion preferences and reuses summaries', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/api/summary/**', route => {
    const sport = route.request().url().split('/').at(-2)!;
    requests.push(sport);
    const live = sport === 'nba';
    return route.fulfill({ json: {
      gameState: live ? 'in' : 'post',
      summary: live ? 'Atlanta leads Denver by eight late in the fourth quarter.' : 'Cleveland held on for a one-run win in New York.',
    } });
  });
  await page.setViewportSize({ width: 768, height: 1024 });
  const board = await openBoard(page);
  await board.getByLabel('Pause rotation').click();
  const ticker = board.getByLabel('Generated game summary');
  await expect(ticker).toHaveCount(0);
  expect(requests).toEqual([]);

  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(ticker).toContainText('Atlanta leads');
  await expect.poll(() => ticker.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(1);
  await board.getByLabel('Next game').click();
  await expect(ticker).toContainText('Cleveland held');
  await expect(ticker).not.toContainText('Atlanta');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => ticker.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
  await board.getByLabel('Previous game').click();
  await expect(ticker).toContainText('Atlanta leads');
  expect(requests).toEqual(['nba', 'mlb']);
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(ticker).toHaveCount(0);
});

test('a live game ending while paused replaces the update with a recap', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.clock.install();
  let final = false;
  await page.route('**/api/summary/nba/1', route => route.fulfill({ json: final
    ? { gameState: 'post', summary: 'Atlanta won the game 104-99.' }
    : { gameState: 'in', summary: '**Atlanta** _leads_ **96–88** after a *surge* with 8:32 remaining in the fourth quarter.', generatedAt: '2026-12-19T01:49:14Z' },
  }));
  const board = await openBoard(page, false, () => 120, () => final ? 'final' : 'live');
  await board.getByLabel('Pause rotation').click();
  const ticker = board.getByLabel('Generated game summary');
  await expect(ticker).toContainText('Atlanta leads');
  await expect(ticker.locator('time')).toHaveText('8:49 PM ET');
  await expect(ticker.locator('.scoreboard__track')).toHaveText('Atlanta leads after a surge.');
  final = true;
  await page.clock.fastForward(31000);
  await expect(ticker.locator('.scoreboard__track')).toHaveText('Atlanta won the game.');
  await expect(ticker).toContainText('Recap');
  await expect(ticker.locator('time')).toHaveCount(0);
});

test('a late summary gets a full pass before rotation', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.clock.install();
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/summary/nba/1', async route => {
    await ready;
    await route.fulfill({ json: { gameState: 'in', summary: 'Atlanta leads Denver by eight points with just over a minute left in the fourth quarter.' } });
  });
  const board = await openBoard(page);
  await page.clock.fastForward(7500);
  release();
  const ticker = board.getByLabel('Generated game summary');
  await expect(ticker).toContainText('Atlanta leads');
  await expect.poll(() => ticker.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(1);
  await page.clock.fastForward(3000);
  await expect(ticker).toContainText('Atlanta');
  await page.clock.fastForward(15000);
  await expect(board.locator('.arena-rotor > .arena-face')).toContainText('Guardians');
});
