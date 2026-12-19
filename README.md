# Sports Scores

> A web app for tracking live NBA, MLB and NFL scores — [live at sports-scores-silk.vercel.app](https://sports-scores-silk.vercel.app)

![Sports Scores dashboard showing Yankees and Knicks score cards](./docs/images/app-screenshot.png)

## Features

- **Live & scheduled scores** — NBA, MLB and NFL games via ESPN's public API (no key required)
- **NFL game situation** — live NFL cards show quarter/clock, down & distance, a 🏈 possession marker, and a red-zone highlight
- **League standings** — NFL, NBA and MLB widgets have a Scores | Standings toggle; favorite teams are highlighted
- **Draggable, resizable widgets** — powered by react-grid-layout; arrange the board however you like
- **Favorite teams** — live games lead each sport, with favorites first among live games and again among the remaining games
- **Auto-refresh** — scores update every 30 seconds; pauses automatically when the browser tab is hidden (Page Visibility API)
- **Themes** — choose from six themes, including The Wire (default), with newspaper headlines, status stamps and tabular scores
- **3D scoreboard** — open the monitor button beside Sports to cycle through your selected leagues every 10 seconds. Choose 5, 10, 15 or 30 seconds, pause, step between games, or filter to live games. The fullscreen button expands the display on supported devices. In landscape, a generated preview, update or recap scrolls beneath the score when available. The ticker omits scorelines from updates and recaps so the large digits remain the score reference. Live summaries show their generation time in Eastern time because scores can refresh sooner. The selected interval is a minimum so the text can finish.
- **Score layouts** — choose Editorial (default) for a lead headline and detailed team rows or Compact for condensed matchups. The layout and theme are saved independently in this browser.
- **Box scores** — open live/final games to view a team-vs-team stat breakdown from ESPN's summary endpoint (NFL adds passing, rushing and receiving leaders)
- **AI summaries** — Amazon Bedrock generates game updates and recaps when configured. See [deployment and production checks](docs/deployment.md).

---

## Quick Start

- Prerequisite: **Node.js 22.12+**
- Install dependencies (one install covers the API and the `client/` workspace):

```bash
cd sports-scores && pnpm install
```

- Run the API and client in separate terminals:

```bash
# Terminal 1 — API (serves the api/ functions on port 3001)
cd sports-scores
pnpm dev

# Terminal 2 — Frontend dev server
cd sports-scores/client
pnpm dev
```

Open **http://localhost:3000** in your browser.

---

## Documentation

- [Getting Started](./docs/getting-started.md) — prerequisites, install steps, scripts, and local development workflow
- [Architecture](./docs/architecture.md) — stack overview, project structure, data flow, and persistence details
- [API Reference](./docs/api.md) — backend endpoints and normalized response shapes
- [Deployment](./docs/deployment.md) — deploying to Vercel (zero config required)
