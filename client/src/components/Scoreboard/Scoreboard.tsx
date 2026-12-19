import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useQueries } from '@tanstack/react-query';
import { scoreOptions } from '../../api/queries';
import ScoreboardDisplay from './ScoreboardDisplay';
import SummaryTicker from './SummaryTicker';
import './Scoreboard.css';

const labels: Record<string, string> = {
  'mens-college-basketball': 'NCAAM',
  'womens-college-basketball': 'NCAAW',
  'college-baseball': 'CBASE',
  'college-softball': 'CSOFT',
};

function readFavorites(sport: string): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(`favoriteTeams.${sport}`) || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

function useScreenAwake() {
  useEffect(() => {
    if (!navigator.wakeLock) return;
    let disposed = false;
    let lock: WakeLockSentinel | undefined;
    async function acquire() {
      if (document.hidden || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (disposed || document.hidden || (lock && !lock.released)) await next.release();
        else lock = next;
      } catch {
        // Low power mode and permissions can prevent wake locks.
      }
    }
    void acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release().catch(() => {});
    };
  }, []);
}

interface ScoreboardProps {
  sports: string[];
  onClose: () => void;
}

export default function Scoreboard({ sports, onClose }: ScoreboardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [fullscreenError, setFullscreenError] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);
  const [paused, setPaused] = useState(false);
  const [landscape, setLandscape] = useState(() => matchMedia('(orientation: landscape)').matches);
  const [readUntil, setReadUntil] = useState(0);
  const rotateAt = useRef(0);
  useEffect(() => {
    const media = matchMedia('(orientation: landscape)');
    const update = () => setLandscape(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [seconds, setSeconds] = useState(10);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [activeId, setActiveId] = useState('');
  const [favorites] = useState(() => Object.fromEntries(sports.map(sport => [sport, readFavorites(sport)])));
  useScreenAwake();

  // Dashboard widgets stay mounted and own polling. Disabled observers still
  // receive every cache update without creating another interval per league.
  const results = useQueries({ queries: sports.map(sport => ({ ...scoreOptions(sport), enabled: false })) });
  const games = results.flatMap(({ data }, i) => {
    const sport = sports[i];
    const ids = favorites[sport] ?? [];
    return (data?.games ?? []).map(game => ({
      game, sport,
      id: `${sport}:${game.id}`,
      league: labels[sport] ?? sport.toUpperCase(),
      favorite: ids.includes(game.awayTeam.id) || ids.includes(game.homeTeam.id),
    }));
  });
  const rank = { live: 0, scheduled: 1, final: 2 };
  games.sort((a, b) => rank[a.game.status] - rank[b.game.status] || Number(b.favorite) - Number(a.favorite));
  const live = games.filter(item => item.game.status === 'live');
  // Clear the preference when the last live game ends so a later kickoff
  // cannot silently re-enable a disabled filter.
  if (liveOnly && !live.length) setLiveOnly(false);
  const filtered = liveOnly && live.length > 0;
  const slides = filtered ? live : games;
  const index = Math.max(0, slides.findIndex(item => item.id === activeId));
  const current = slides[index];
  const count = slides.length;
  const nextId = count ? slides[(index + 1) % count].id : '';
  const hasError = results.some(result => result.isError);
  const loading = results.some(result => result.isPending);

  // Track a fixture by league and event rather than array position during polling.
  if (current && current.id !== activeId) setActiveId(current.id);

  // A late summary can extend a slide, but never restart its base interval.
  useEffect(() => {
    rotateAt.current = Date.now() + seconds * 1000;
  }, [activeId, seconds, paused, count]);

  useEffect(() => {
    if (paused || count < 2) return;
    const deadline = Math.max(rotateAt.current, readUntil);
    const timer = window.setTimeout(() => {
      setDirection(1);
      setActiveId(nextId);
    }, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [activeId, nextId, seconds, paused, count, readUntil]);

  useEffect(() => {
    const element = dialog.current!;
    const target = screen.current!;
    element.showModal();
    element.focus();
    function syncFullscreen() {
      setFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      element.close();
      if (document.fullscreenElement === target) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        // Modal dialogs cannot themselves be fullscreen targets.
        await screen.current!.requestFullscreen();
        if (!dialog.current) await document.exitFullscreen();
      }
    } catch {
      setFullscreenError(true);
    }
  }

  function move(step: 1 | -1) {
    if (count < 2) return;
    setDirection(step);
    setActiveId(slides[(index + step + count) % count].id);
  }

  function handleKey(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.target instanceof HTMLSelectElement || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowRight') move(1);
    else if (event.key === 'ArrowLeft') move(-1);
    else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement) && count > 1) setPaused(!paused);
    else return;
    event.preventDefault();
  }

  return createPortal(
    <dialog ref={dialog} className="scoreboard-dialog" aria-label="3D scoreboard" onCancel={onClose} onKeyDown={handleKey}>
      <div className="scoreboard" ref={screen}>
        <header className="scoreboard__bar">
          <strong>Sports Scores</strong>
          <button
            aria-pressed={filtered}
            aria-label="Live only"
            disabled={!live.length}
            onClick={() => setLiveOnly(!liveOnly)}
          >
            Live only · {live.length}
          </button>
          {document.fullscreenEnabled && (
            <button aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} onClick={toggleFullscreen}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={fullscreen ? 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6' : 'M3 9V3h6m12 6V3h-6M3 15v6h6m12-6v6h-6'} />
              </svg>
            </button>
          )}
          <button aria-label="Close scoreboard" onClick={onClose}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19L19 5" /></svg>
          </button>
        </header>

        {fullscreenError && <p role="status">Fullscreen unavailable. Using the browser window.</p>}
        {hasError && current && <p role="status">Some scores may be out of date.</p>}
        {current ? (
          <ScoreboardDisplay game={current.game} league={current.league} direction={direction} paused={paused} />
        ) : (
          <div className="scoreboard__empty" role="status">
            {!sports.length ? 'Select a sport on the dashboard.' : loading ? 'Loading scores…'
              : hasError ? 'Scores unavailable. Retrying automatically…' : 'No games today.'}
          </div>
        )}

        {landscape && current && (
          <SummaryTicker
            key={`${current.id}:${current.game.status}`}
            sport={current.sport}
            game={current.game}
            onDeadline={setReadUntil}
          />
        )}

        <footer className="scoreboard__bar">
          <output aria-label="Game number">{count ? index + 1 : 0} / {count}</output>
          <div className="scoreboard__transport">
            <button aria-label="Previous game" disabled={count < 2} onClick={() => move(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button aria-label={paused ? 'Play rotation' : 'Pause rotation'} disabled={count < 2} onClick={() => setPaused(!paused)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" stroke="none" d={paused ? 'M6 3l15 9-15 9z' : 'M5 4h5v16H5zm9 0h5v16h-5z'} />
              </svg>
            </button>
            <button aria-label="Next game" disabled={count < 2} onClick={() => move(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </div>
          <select aria-label="Rotation speed" value={seconds} onChange={event => setSeconds(Number(event.target.value))}>
            {[5, 10, 15, 30].map(value => <option key={value} value={value}>{value}s</option>)}
          </select>
        </footer>
      </div>
    </dialog>,
    document.body
  );
}
