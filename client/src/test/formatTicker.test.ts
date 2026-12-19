import { expect, it } from 'vitest';
import { formatTicker } from '../components/Scoreboard/formatTicker';

it.each([
  ['The Hornets lead the Thunder **96–86 with 3:01 remaining**.', 'The Hornets lead the Thunder with 3:01 remaining.'],
  ['Atlanta won, 112-101, after a 12-0 run.', 'Atlanta won, after a 12-0 run.'],
  ['Boston took a 3-1 lead.', 'Boston took a lead.'],
  ['The teams are tied at 2–2.', 'The teams are tied.'],
  ['Boston won by a score of 4 to 1.', 'Boston won.'],
  ['Detroit won (4—1).', 'Detroit won.'],
  ['Finalists went 8-12 from deep.', 'Finalists went 8-12 from deep.'],
  ['Final score: 104–99. Atlanta dominated.', 'Atlanta dominated.'],
  ['Atlanta improved to 15-7.', 'Atlanta improved to 15-7.'],
  ['They shot 49% from three (19-39) with a 33-24 rebounding edge.',
    'They shot 49% from three (19-39) with a 33-24 rebounding edge.'],
  ['96-88', ''],
])('formats %s for the scoreboard', (input, output) => {
  expect(formatTicker(input, false)).toBe(output);
});

it('keeps records in previews', () => {
  expect(formatTicker('Atlanta (9-4) hosts Miami.', true)).toBe('Atlanta (9-4) hosts Miami.');
});
