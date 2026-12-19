import { expect, it } from 'vitest';
import { formatTicker } from '../components/Scoreboard/formatTicker';

it.each([
  ['The Hornets lead the Thunder **96–86 with 3:01 remaining**.', 'The Hornets lead the Thunder.'],
  ['Charlotte leads 99-91 with 9:33 remaining in the fourth quarter.', 'Charlotte leads.'],
  ['With 1:49 left in Q3, the Knicks are rallying.', 'The Knicks are rallying.'],
  ['Boston leads, 4–2, with 0:08.5 to go in OT.', 'Boston leads.'],
  ['Miami leads with just over a minute left in the first half.', 'Miami leads.'],
  ['With 2:15 left in the fourth, the Knicks lead.', 'The Knicks lead.'],
  ['He scored 18 points in 23:41 of action.', 'He scored 18 points in 23:41 of action.'],
  ['Miami had 32:11 of possession.', 'Miami had 32:11 of possession.'],
  ['He scored 15 points in 12 minutes.', 'He scored 15 points in 12 minutes.'],
  ['Game starts at 7:30 PM ET.', 'Game starts at 7:30 PM ET.'],
  ['96–88 with 0:30 to play.', ''],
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
