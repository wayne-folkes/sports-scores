import { test, expect } from '@playwright/test';
import type { Game } from '../../../../api/_lib/types';

function team(abbreviation: string, name: string) {
  return { id: abbreviation, abbreviation, name, shortName: name, logo: '', record: '' };
}

const games: Game[] = [
  {
    id: '1', status: 'final', statusDetail: 'Final', startTime: null, prediction: null,
    awayTeam: team('POR', 'Trail Blazers'), homeTeam: team('IND', 'Pacers'),
    awayScore: 108, homeScore: 100,
  },
  {
    id: '2', status: 'live', statusDetail: '1:11 - 4th', startTime: null, prediction: null,
    awayTeam: team('ATL', 'Hawks'), homeTeam: team('DEN', 'Nuggets'),
    awayScore: 120, homeScore: 112,
  },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('visibleSports', JSON.stringify(['nba']));
    localStorage.setItem('favoriteTeams.nba', JSON.stringify(['IND', 'BOS']));
  });
  await page.route('**/api/scores/nba', route => route.fulfill({ json: { games } }));
  await page.route('**/api/teams/nba', route => route.fulfill({ json: { teams: [] } }));
  await page.goto('/');
});

test('layout and theme persist independently', async ({ page }) => {
  const editorial = page.getByRole('button', { name: 'Editorial' });
  const compact = page.getByRole('button', { name: 'Compact' });
  const theme = page.getByRole('combobox', { name: 'Select theme' });

  await expect(editorial).toHaveAttribute('aria-pressed', 'true');
  await compact.click();
  await expect(theme).toHaveValue('wire');
  await theme.selectOption('midnight-blue');
  await expect(page.locator('.compact-game')).toHaveCount(2);
  await page.reload();
  await expect(theme).toHaveValue('midnight-blue');
  await expect(compact).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.compact-game')).toHaveCount(2);

  await editorial.click();
  await expect(theme).toHaveValue('midnight-blue');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.locator('.compact-game')).toHaveCount(0);
});

test('live games precede favorite finals in both layouts and open the correct box score', async ({ page }) => {
  await page.route('**/api/boxscore/nba/2', route => route.fulfill({ json: games[1] }));
  await page.route('**/api/summary/nba/2', route => route.fulfill({ status: 404 }));
  const articles = page.getByRole('article');
  await expect(articles).toHaveCount(2);
  await expect(articles.first()).toContainText('Hawks');
  await expect(articles.last()).toContainText('Pacers');

  await page.getByRole('button', { name: 'Compact' }).click();
  const rows = page.locator('.compact-game');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('ATL');
  await expect(rows.last()).toContainText('IND');
  await rows.first().click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Hawks at Nuggets' })).toBeVisible();
});

test('narrow phones fit the layout controls and compact scores', async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.setViewportSize({ width: 320, height: 640 });
  const compact = page.getByRole('button', { name: 'Compact' });
  await expect(compact).toBeInViewport({ ratio: 1 });
  await compact.click();
  const row = page.locator('.compact-game').first();
  await expect(row).toContainText('120');
  await expect(row).toContainText('112');
  expect(await row.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('favorites lead each group and only the lead game gets a headline', async ({ page }) => {
  const favoriteLive = { ...games[1], id: '3', awayTeam: team('BOS', 'Celtics'), homeTeam: team('NYK', 'Knicks') };
  const otherFinal = { ...games[0], id: '4', awayTeam: team('MIA', 'Heat'), homeTeam: team('DAL', 'Mavericks') };
  await page.route('**/api/scores/nba', route => route.fulfill({
    json: { games: [otherFinal, games[0], games[1], favoriteLive] },
  }));
  await page.reload();
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(4);
  await expect(page.locator('article h3')).toHaveCount(1);
  await expect(cards.first().getByRole('heading')).toContainText('Celtics');
  await expect(cards).toHaveText([/Celtics/, /Hawks/, /Pacers/, /Heat/]);
  await page.getByRole('button', { name: 'Compact' }).click();
  await expect(cards).toHaveText([/BOS/, /ATL/, /IND/, /MIA/]);
  await expect(page.locator('article h3')).toHaveCount(0);
  await page.getByRole('button', { name: 'Editorial' }).click();
  await expect(cards.first().getByRole('button', { name: 'View box score for Celtics at Knicks' })).toBeVisible();
});
