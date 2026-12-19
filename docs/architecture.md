# Architecture

[Back to README](../README.md)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript, Vite, react-grid-layout, TanStack Query |
| Backend | Node.js 22.12+ serverless functions in `api/` in TypeScript (served locally by `scripts/dev-api.ts` via tsx) |
| Data | ESPN public scoreboard, teams, standings, and summary endpoints |
| AI summaries | Amazon Bedrock, cached in DynamoDB; AWS reached from Vercel via OIDC |
| Infrastructure | Terraform (AWS), Vercel (hosting) |

## Project Structure

```text
sports-scores/
├── api/                     # Vercel serverless functions (production)
│   ├── _lib/
│   │   ├── types.ts         # Response types shared with the client
│   │   ├── http.ts          # Request/response helper types
│   │   ├── config.ts        # ESPN base URL and summary endpoints
│   │   ├── fetchWithTimeout.ts
│   │   ├── normalize.ts     # Scoreboard/boxscore normalization
│   │   ├── football.ts      # NFL situation and player-stat normalization
│   │   ├── teams.ts         # Team normalization
│   │   ├── standings.ts     # Standings normalization
│   │   ├── summarize.ts     # Bedrock prompt + model selection
│   │   ├── summaryHandler.ts # Summary cache/lock/generate flow
│   │   └── summaryStore.ts  # DynamoDB cache access
│   ├── health.ts            # GET /api/health
│   ├── scores/[sport].ts    # GET /api/scores/:sport
│   ├── teams/[sport].ts     # GET /api/teams/:sport
│   ├── standings/[sport].ts # GET /api/standings/:sport
│   ├── boxscore/[sport]/
│   │   └── [eventId].ts     # GET /api/boxscore/:sport/:eventId
│   └── summary/[sport]/
│       └── [eventId].ts     # GET /api/summary/:sport/:eventId
├── scripts/
│   ├── dev-api.ts           # Serves api/ on port 3001 for local dev
│   └── smoke.ts             # Post-deploy smoke test against a deployed URL
├── test/                    # Node test suite for api/ (pnpm test at root, via tsx)
├── client/                  # React SPA on port 3000 (pnpm workspace)
│   └── src/
│       ├── api/queries.ts      # TanStack Query hooks typed with api/_lib/types.ts
│       ├── components/
│       │   ├── CompactGame/    # Condensed game row shared by all themes
│       │   ├── Dashboard/      # Responsive grid, sport picker and score layout
│       │   ├── Scoreboard/     # Fullscreen rotation, controls and 3D game faces
│       │   ├── SportWidget/    # Score fetching, refresh, Scores | Standings toggle
│       │   ├── ScoreCard/      # Individual matchup cards
│       │   ├── StandingsTable/ # League standings view
│       │   ├── TeamSelector/   # Favorite-team selection modal
│       │   ├── BoxScoreModal/  # Box score + AI summary modal
│       │   └── WireBulletin/   # "The Wire" theme bulletins
│       ├── hooks/              # useLocalStorage, usePrevious, useRelativeTime
│       └── utils/              # colors, gameStatus, generateHeadline
├── terraform/               # AWS: DynamoDB, IAM/OIDC roles, Bedrock budget cutoff
├── ios/                     # Native SwiftUI app, widgets, watchOS
├── docs/
│   ├── api.md
│   ├── architecture.md
│   ├── deployment.md
│   ├── getting-started.md
│   ├── improvements.md
│   └── images/
└── README.md
```

## Data Flow

1. The React client requests normalized sports data from the `api/` functions (Vercel in production, `scripts/dev-api.ts` locally) through the TanStack Query hooks in `client/src/api/queries.ts`. Components asking for the same data share one request and one cached response; scores poll every 30 s (live box scores too), polling pauses while the tab is hidden, and data refetches when the tab becomes visible.
2. The API fetches raw ESPN data and converts it into shapes tailored for the UI; Vercel's CDN caches responses per the `Cache-Control` headers.
3. Widgets render all games for each selected sport, prioritizing live games and favorites.
4. Opening a box score triggers a second API request to ESPN's summary endpoint for that event.
5. The box score modal also requests `/api/summary`, which returns a Bedrock-generated write-up, cached in DynamoDB per game state. All game states default to the global Amazon Ergo inference profile with distinct prompts for previews, updates and recaps. The app role permits the profile in the source region and the underlying model in its destination regions.

## Persistence

The app prefers browser storage for user-specific state.

| Key | Value |
|-----|-------|
| `favoriteTeams.nba` | Array of favorited NBA team IDs |
| `favoriteTeams.mlb` | Array of favorited MLB team IDs |
| `favoriteTeams.nfl` | Array of favorited NFL team IDs |
| `widgetView.<sport>` | `scores` or `standings` — the selected tab for NFL/NBA/MLB widgets |
| `visibleSports` | Selected sport IDs in dashboard order |
| `theme` | Color and typography theme (default `wire`) |
| `scoreLayout` | Dashboard-wide `editorial` (default) or `compact` |

## UX Behaviors

- The 3D scoreboard opens in a modal over the mounted dashboard. It observes the existing score queries without additional polling. It cycles through live games, upcoming games and finals, prioritizing favorites within each group. Live only falls back to all games when none are live.
- The scoreboard tracks each slide by sport and event ID. Score refreshes update the active face without restarting the 3D turn. Reduced motion disables the turn. The board requests a screen wake lock when supported and remains usable in the browser viewport if native fullscreen is unavailable.
- In landscape, only the current matchup requests a summary through the box score query cache. The ticker ignores mismatched game states, refreshes live summaries every three minutes, and extends the rotation interval for a full pass. Pausing holds the game while the ticker keeps moving. Reduced motion displays static, scrollable text.
- Each league shows live games first, followed by the rest of the slate. Favorites lead each group, preserving feed order within each priority. Standings and league positions are independent of game order.
- Editorial features one headline per league with detailed cards. Compact uses abbreviated matchups, status and scores or start times. Both layouts support box scores for live and completed games and work with every theme.
- Widgets can be dragged and resized independently.
- Overflowing score lists scroll inside each widget instead of stretching the page.
- Final games can show overtime or extra-inning labels when ESPN includes that detail.
