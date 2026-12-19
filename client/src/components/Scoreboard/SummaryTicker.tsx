import { useEffect, useRef } from 'react';
import type { Game } from '../../../../api/_lib/types';
import { formatScheduledTime } from '../../utils/gameStatus';
import { useSummary } from '../../api/queries';
import { formatTicker } from './formatTicker';

interface Props {
  sport: string;
  game: Game;
  onDeadline: (milliseconds: number) => void;
}

const states = { scheduled: 'pre', live: 'in', final: 'post' } as const;
const labels = { scheduled: 'Preview', live: 'Update', final: 'Recap' };

export default function SummaryTicker({ sport, game, onDeadline }: Props) {
  const state = states[game.status];
  const { data } = useSummary(sport, game.id, state);
  const summary = data?.gameState === state ? formatTicker(data.summary, state === 'pre') : '';
  const asOf = state === 'in' && data?.generatedAt ? formatScheduledTime(data.generatedAt) : '';
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const line = text.current;
    if (!line || !summary) {
      onDeadline(0);
      return;
    }

    // Measure the actual type so a TV and a small tablet scroll at the same
    // reading pace. A new matchup unmounts the old line and its animation.
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | undefined;
    function measure() {
      animation?.cancel();
      if (motion.matches || !line) {
        onDeadline(0);
        return;
      }
      const em = parseFloat(getComputedStyle(line).fontSize);
      const duration = Math.ceil(1000 * line.offsetWidth / (7 * em));
      onDeadline(Date.now() + duration + 1000);
      animation = line.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }],
        { duration, delay: 1000, iterations: Infinity },
      );
    }
    const observer = new ResizeObserver(measure);
    observer.observe(line);
    motion.addEventListener('change', measure);
    return () => {
      onDeadline(0);
      observer.disconnect();
      motion.removeEventListener('change', measure);
      animation?.cancel();
    };
  }, [summary, onDeadline]);

  if (!summary) return null;
  return (
    <aside className="scoreboard__ticker" aria-label="Generated game summary">
      <strong>
        {labels[game.status]}
        {asOf && <time dateTime={data?.generatedAt}>{asOf}</time>}
      </strong>
      <div className="scoreboard__track">
        <span ref={text}>{summary}</span>
      </div>
    </aside>
  );
}
