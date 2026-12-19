import { useState, useEffect } from 'react';
import { ResponsiveGridLayout, useContainerWidth } from 'react-grid-layout';
import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import SportWidget from '../SportWidget';
import Scoreboard from '../Scoreboard';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import './Dashboard.css';

const ALL_SPORTS = ['nba', 'mlb', 'nfl', 'mens-college-basketball', 'womens-college-basketball', 'college-baseball', 'college-softball'];

const SPORT_LABELS: Record<string, string> = {
  nba: 'NBA',
  mlb: 'MLB',
  nfl: 'NFL',
  'mens-college-basketball': "Men's College Basketball",
  'womens-college-basketball': "Women's College Basketball",
  'college-baseball': 'College Baseball',
  'college-softball': 'College Softball',
};

function buildLayouts(sports: string[]) {
  const count = sports.length;
  if (count === 0) return { lg: [], md: [], sm: [], xs: [], xxs: [] };

  // On large screens, fit up to 2 per row
  const colsPerRow = Math.min(count, 2);
  const wLg = Math.floor(12 / colsPerRow);
  const wMd = Math.floor(10 / colsPerRow);

  const makeLayout = (w: number, cols: number) =>
    sports.map((sport, i) => ({
      i: sport,
      x: (i % cols) * w,
      y: Math.floor(i / cols) * 8,
      w,
      h: 8,
    }));

  return {
    lg: makeLayout(wLg, colsPerRow),
    md: makeLayout(wMd, colsPerRow),
    sm: sports.map((sport, i) => ({ i: sport, x: 0, y: i * 8, w: 6, h: 8 })),
    xs: sports.map((sport, i) => ({ i: sport, x: 0, y: i * 8, w: 4, h: 8 })),
    xxs: sports.map((sport, i) => ({ i: sport, x: 0, y: i * 8, w: 2, h: 8 })),
  };
}

// Read matchMedia on first render so isMobile is correct before any touch fires.
function useIsMobile(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`;
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  );

  useEffect(() => {
    const mq = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [query]);

  return isMobile;
}

export default function Dashboard() {
  const [visibleSports, setVisibleSports] = useLocalStorage<string[]>('visibleSports', ['nba', 'mlb']);
  const [layout, setLayout] = useLocalStorage('scoreLayout', 'editorial');
  const compact = layout === 'compact';
  const [showBoard, setShowBoard] = useState(false);
  const [showSportPicker, setShowSportPicker] = useState(false);
  const { width, containerRef } = useContainerWidth();
  const isMobile = useIsMobile(768);

  const layouts = buildLayouts(visibleSports);

  const toggleSport = (sport: string) => {
    setVisibleSports((prev) =>
      prev.includes(sport) ? prev.filter((s) => s !== sport) : [...prev, sport]
    );
  };

  return (
    <section className="dashboard">
      <div className="dashboard__toolbar">
        <button
          className="dashboard__toggle-btn"
          aria-expanded={showSportPicker}
          onClick={() => setShowSportPicker(!showSportPicker)}
        >
          Sports
        </button>
        <button
          className="dashboard__toggle-btn dashboard__board"
          aria-label="Open 3D scoreboard"
          aria-haspopup="dialog"
          title="Open 3D scoreboard"
          onClick={() => setShowBoard(true)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <rect x="2" y="4" width="20" height="14" rx="2" />
            <path d="M8 21h8M12 18v3" />
            <path d="M10 8l5 3-5 3z" fill="currentColor" strokeLinejoin="round" />
          </svg>
          3D<span>Scoreboard</span>
        </button>
        <div className="dashboard__layouts" role="group" aria-label="Score layout">
          <button aria-pressed={!compact} onClick={() => setLayout('editorial')}>Editorial</button>
          <button aria-pressed={compact} onClick={() => setLayout('compact')}>Compact</button>
        </div>
        {showSportPicker && (
          <div className="dashboard__sport-picker">
            {ALL_SPORTS.map((sport) => (
              <label key={sport} className="dashboard__sport-option">
                <input
                  type="checkbox"
                  checked={visibleSports.includes(sport)}
                  onChange={() => toggleSport(sport)}
                />
                <span>{SPORT_LABELS[sport]}</span>
              </label>
            ))}
          </div>
        )}
      </div>
      {showBoard && <Scoreboard sports={visibleSports} onClose={() => setShowBoard(false)} />}
      <div ref={containerRef} className="dashboard-container">
        {isMobile && (
          <div className="dashboard-mobile-stack">
            {visibleSports.map((sport) => (
              <div key={sport} className="dashboard-mobile-stack__item">
                <SportWidget sport={sport} compact={compact} isReorderable={false} />
              </div>
            ))}
          </div>
        )}
        {!isMobile && visibleSports.length > 0 && (
          <ResponsiveGridLayout
            className="dashboard-grid"
            layouts={layouts}
            breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
            cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
            rowHeight={60}
            // v2 reads drag options from dragConfig; a bare draggableHandle prop
            // is ignored. (Phones render the stacked layout above, not this grid.)
            dragConfig={{ handle: '.drag-handle' }}
            margin={[18, 18]}
            width={width}
          >
            {visibleSports.map((sport) => (
              <div key={sport} className="dashboard-widget-wrapper">
                <SportWidget sport={sport} compact={compact} />
              </div>
            ))}
          </ResponsiveGridLayout>
        )}
        {visibleSports.length === 0 && (
          <div className="dashboard__empty">
            No sports selected. Click <strong>Sports</strong> above to add some.
          </div>
        )}
      </div>
    </section>
  );
}
