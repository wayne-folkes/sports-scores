import type { Game, TeamInfo } from '../../../api/_lib/types';
import { getFinalStatusLabel, formatScheduledTime } from './gameStatus';

function teamLabel(team: TeamInfo | undefined): string {
  return team?.shortName || team?.name || 'Team';
}

function marginVerb(margin: number): string {
  if (margin <= 4) return 'edge';
  if (margin <= 14) return 'beat';
  return 'rout';
}

export function generateHeadline(game: Game): string {
  const { status, statusDetail, startTime, homeTeam, awayTeam, homeScore, awayScore } = game;

  const home = teamLabel(homeTeam);
  const away = teamLabel(awayTeam);

  if (status === 'scheduled') {
    const time = formatScheduledTime(startTime);
    return time ? `${away} and ${home} meet at ${time}` : `${away} and ${home} face off today`;
  }

  if (homeScore == null || awayScore == null) return `${away} at ${home}`;
  if (homeScore === awayScore) {
    return status === 'live' ? `${away} and ${home} tied` : `${away} and ${home} finish level`;
  }

  const winner = homeScore > awayScore ? home : away;
  const loser = homeScore > awayScore ? away : home;
  const margin = Math.abs(homeScore - awayScore);
  if (status === 'live') return `${winner} ahead of ${loser} by ${margin}`;
  if (/OT/i.test(getFinalStatusLabel(statusDetail))) return `${winner} outlast ${loser} in overtime`;
  return `${winner} ${marginVerb(margin)} ${loser} by ${margin}`;
}
