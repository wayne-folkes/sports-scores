import type { Game } from '../../../../api/_lib/types';
import { formatScheduledTime, getFinalStatusLabel } from '../../utils/gameStatus';
import './CompactGame.css';

interface CompactGameProps {
  game: Game;
  onOpenBoxScore: () => void;
}

export default function CompactGame({ game, onOpenBoxScore }: CompactGameProps) {
  const { awayTeam, homeTeam, awayScore, homeScore, status, statusDetail } = game;
  const matchup = (
    <span className="compact-game__matchup">
      {awayTeam.abbreviation || awayTeam.shortName || awayTeam.name}
      <span className="compact-game__at"> @ </span>
      {homeTeam.abbreviation || homeTeam.shortName || homeTeam.name}
    </span>
  );
  const teams = `${awayTeam.name} at ${homeTeam.name}`;

  if (status === 'scheduled') {
    return (
      <article className="compact-game" title={teams}>
        <div className="compact-game__row compact-game__row--scheduled">
          {matchup}
          <span>{formatScheduledTime(game.startTime) || 'TBD'}</span>
        </div>
      </article>
    );
  }

  const live = status === 'live';
  const label = live ? 'Live' : getFinalStatusLabel(statusDetail);
  const clock = live && statusDetail ? ` ${statusDetail}` : '';
  const score = `${awayScore ?? '–'} – ${homeScore ?? '–'}`;

  return (
    <article className="compact-game">
      <button
        type="button"
        className="compact-game__row"
        onClick={onOpenBoxScore}
        aria-label={`View box score for ${teams}, ${score}, ${label}${clock}`}
        title={`View box score for ${teams}`}
      >
        <span className={`compact-game__status${live ? ' compact-game__status--live' : ''}`}>
          <span className="compact-game__stamp">{label}</span>
          {clock && <span className="compact-game__clock">{clock}</span>}
        </span>
        {matchup}
        <strong className="compact-game__score">{score}</strong>
      </button>
    </article>
  );
}
