import { useState } from 'react';
import type { Game } from '../../../../api/_lib/types';
import { getFinalStatusLabel, formatScheduledTime } from '../../utils/gameStatus';
import { generateHeadline } from '../../utils/generateHeadline';
import './WireBulletin.css';

// Tracks how many times `score` has changed. Used as a React `key` on the
// score element so each change remounts it, replaying the CSS flash
// animation — no timers or effect-driven state needed to turn it back off.
function useChangeCount(score: number | null): number {
  const [state, setState] = useState({ score, count: 0 });

  if (state.score !== score) {
    setState({ score, count: score != null && state.score != null ? state.count + 1 : state.count });
  }

  return state.count;
}

interface WireBulletinProps {
  game: Game;
  featured?: boolean;
  onOpenBoxScore?: (game: Game) => void;
}

export default function WireBulletin({ game, featured, onOpenBoxScore }: WireBulletinProps) {
  const {
    status,
    statusDetail,
    startTime,
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
  } = game;

  const isLive = status === 'live';
  const isFinal = status === 'final';
  const showScores = isLive || isFinal;
  const canViewBoxScore = Boolean(onOpenBoxScore) && (isLive || isFinal);

  const homeChangeCount = useChangeCount(homeScore);
  const awayChangeCount = useChangeCount(awayScore);
  let stampText = formatScheduledTime(startTime) || 'TBD';
  let stampClass = 'wire-bulletin__stamp--sched';
  if (isLive) {
    stampText = statusDetail ? `Live · ${statusDetail}` : 'Live';
    if (game.situation?.shortDownDistanceText) stampText += ` · ${game.situation.shortDownDistanceText}`;
    if (game.situation?.isRedZone) stampText += ' · Red zone';
    stampClass = 'wire-bulletin__stamp--live';
  } else if (isFinal) {
    stampText = getFinalStatusLabel(statusDetail);
    stampClass = 'wire-bulletin__stamp--final';
  }

  const handleOpen = () => {
    if (canViewBoxScore) onOpenBoxScore?.(game);
  };

  return (
    <article className="wire-bulletin">
      <div className="wire-bulletin__top">
        <span className={`wire-bulletin__stamp ${stampClass}`}>{stampText}</span>
        {canViewBoxScore && (
          <button className="wire-bulletin__action" aria-label={`View box score for ${awayTeam.name} at ${homeTeam.name}`} onClick={handleOpen}>View box score</button>
        )}
      </div>
      {featured && <h3 className="wire-bulletin__headline">{generateHeadline(game)}</h3>}
      {([awayTeam, homeTeam] as const).map((team, index) => {
        const score = index === 0 ? awayScore : homeScore;
        const other = index === 0 ? homeScore : awayScore;
        const changes = index === 0 ? awayChangeCount : homeChangeCount;
        const leading = score != null && other != null && score > other;
        return (
          <div key={team.id} className="wire-bulletin__row">
            <span className="wire-bulletin__team">
              {leading ? <strong>{team.shortName || team.name}</strong> : team.shortName || team.name}
              {team.record && <small> ({team.record})</small>}
            </span>
            {showScores && (
              <span key={changes} className={`wire-bulletin__score${changes ? ' wire-bulletin__score--flash' : ''}`}>
                {score ?? '–'}
              </span>
            )}
          </div>
        );
      })}
    </article>
  );
}
