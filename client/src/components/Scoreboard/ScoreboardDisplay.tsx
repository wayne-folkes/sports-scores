import { useState } from 'react';
import type { Game, TeamInfo } from '../../../../api/_lib/types';
import { formatScheduledTime, getFinalStatusLabel } from '../../utils/gameStatus';
import './ScoreboardDisplay.css';

interface Matchup {
  game: Game;
  league: string;
}

interface ScoreboardDisplayProps extends Matchup {
  direction: 1 | -1;
  paused: boolean;
}

// Seven individually lit segments per digit. Equal view boxes keep the score
// steady when the font loads or a narrow digit replaces a wide one.
const segments = [
  'M6 2H46L40 8H12Z',
  'M48 4V40L45 43L42 40V10Z',
  'M45 47L48 50V86L42 80V50Z',
  'M6 88L12 82H40L46 88Z',
  'M4 50L7 47L10 50V80L4 86Z',
  'M4 4L10 10V40L7 43L4 40Z',
  'M8 45L11 42H41L44 45L41 48H11Z',
];
const lit: Record<string, string> = {
  0: '012345', 1: '12', 2: '01346', 3: '01236', 4: '1256',
  5: '02356', 6: '023456', 7: '012', 8: '0123456', 9: '012356', '–': '6',
};

function Digits({ value }: { value: number | null }) {
  const score = String(value ?? '–');
  return (
    <span className="arena-digits">
      <span className="arena-sr">{score}</span>
      {Array.from(score, (digit, i) => (
        <svg key={i} aria-hidden="true" viewBox="0 0 52 90">
          {segments.map((path, n) => (
            <path key={n} d={path} fill={lit[digit]?.includes(String(n)) ? 'currentColor' : '#192128'} />
          ))}
        </svg>
      ))}
    </span>
  );
}

function Crest({ team }: { team: TeamInfo }) {
  const [failed, setFailed] = useState(false);
  return team.logo && !failed
    ? <img src={team.logo} alt="" onError={() => setFailed(true)} />
    : <span aria-hidden="true">{team.abbreviation || team.name.slice(0, 3)}</span>;
}

function Face({ game, league }: Matchup) {
  const sameNickname = game.homeTeam.shortName === game.awayTeam.shortName;
  const live = game.status === 'live';
  const scheduled = game.status === 'scheduled';
  const clock = scheduled ? formatScheduledTime(game.startTime) || 'TBD'
    : live ? game.statusDetail || 'In progress' : getFinalStatusLabel(game.statusDetail);

  return (
    <div className="arena-face">
      <div className="arena-strip">
        <span>{league}</span>
        <strong>{clock}</strong>
        <span className={live ? 'arena-live' : undefined}>
          {live ? '● Live' : scheduled ? 'Upcoming' : 'Full time'}
        </span>
      </div>
      {(['away', 'home'] as const).map((side) => {
        const team = side === 'away' ? game.awayTeam : game.homeTeam;
        const score = side === 'away' ? game.awayScore : game.homeScore;
        return (
          <div className={`arena-team arena-team--${side}`} key={side}>
            <div className="arena-identity">
              <div className="arena-crest"><Crest key={team.logo} team={team} /></div>
              <div className="arena-team-copy">
                <span>{side}{game.situation?.possession === side && live ? ' · Possession' : ''}</span>
                <strong title={team.name}>{sameNickname ? team.name : team.shortName || team.name || team.abbreviation}</strong>
              </div>
            </div>
            <Digits value={scheduled ? null : score} />
          </div>
        );
      })}
    </div>
  );
}

export default function ScoreboardDisplay({ game, league, direction, paused }: ScoreboardDisplayProps) {
  // Keep the face we just left for the other side of the 90-degree turn.
  // Score and clock updates within the same game must not restart the turn.
  const [faces, setFaces] = useState<{ current: Matchup; prior?: Matchup }>({ current: { game, league } });
  const { current, prior } = faces;
  if (current.game !== game || current.league !== league) {
    const changed = current.game.id !== game.id || current.league !== league;
    const reducedMotion = changed && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setFaces({ current: { game, league }, prior: reducedMotion ? undefined : changed ? current : prior });
  }

  return (
    <div className="arena-stage" aria-live={paused ? 'polite' : 'off'}>
      <div
        key={`${league}-${game.id}`}
        onAnimationEnd={(event) => {
          if (event.animationName === 'arena-flip') setFaces({ current });
        }}
        className={`arena-rotor${prior ? ' arena-turn' : ''}${direction < 0 ? ' arena-reverse' : ''}`}
      >
        {prior && <div className="arena-prior" aria-hidden="true"><Face {...prior} /></div>}
        <Face game={game} league={league} />
      </div>
    </div>
  );
}
