import { test, expect, type Page } from '@playwright/test';

const team = (name: string, abbreviation: string) => ({
  name, shortName: name, id: abbreviation, abbreviation, logo: '', record: '',
});

async function openBoard(page: Page, empty = false, onNba = () => 120) {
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
    json: { games: empty ? [] : [route.request().url().endsWith('nba') ? { ...nba, awayScore: onNba() } : mlb] },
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
