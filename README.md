# 🗺 U.S. 50 States Quiz Game

An interactive, browser-based geography quiz to test your knowledge of all 50 U.S. states. No installation, no login required — just open and play.

---

## Demo

![U.S. States Quiz](https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Blank_US_Map_%28states_only%29.svg/800px-Blank_US_Map_%28states_only%29.svg.png)

---

## Features

### Game Modes
- **📍 Pin Mode** — A state name is shown as a prompt. Click the correct state on a blank map.
- **🔤 Multiple Choice** — A state is highlighted on the map. Pick its name from 4 options.

### Scoring & Feedback
- **3 attempts** per state in Pin Mode
  - ✅ **Green** — Correct on the first try
  - 🟡 **Yellow** — Correct after 1–2 wrong attempts
  - ❌ **Red** — All 3 attempts used without a correct answer
- Correctly and incorrectly answered states remain colored on the map for the whole round, so you can see your progress at a glance
- Real-time score counter and timer in the HUD

### Progress Tracking
- Session high scores saved locally via `localStorage` — no account needed
- High scores shown per mode (Pin / Multiple Choice) on the home screen

---

## How to Play

1. Open `index.html` in any modern browser (Chrome, Firefox, Safari, Edge)
2. Choose a game mode
3. Answer all 50 states
4. See your final score, time, and whether you set a new high score

> **Note:** An internet connection is required on first load to fetch the map data and library scripts from CDN.

---

## Project Structure

```
├── index.html        # App shell — all three views (Home, Game, Results)
├── styles.css        # All styles including map state colors
├── states-data.js    # Data for all 50 states (name, abbreviation, FIPS code, region)
└── app.js            # Game logic — map rendering, Pin Mode, Multiple Choice, scoring
```

---

## Tech Stack

| Technology | Purpose |
|---|---|
| Vanilla HTML / CSS / JS | UI, game logic, styling |
| [D3.js v7](https://d3js.org/) (CDN) | SVG map rendering and geographic projection |
| [TopoJSON Client](https://github.com/topojson/topojson-client) (CDN) | Decoding US states topology |
| [US Atlas](https://github.com/topojson/us-atlas) (CDN) | US states map data |
| `localStorage` | Guest high score persistence |

No build tools, no frameworks, no npm required.

---

## Running Locally

```bash
git clone https://github.com/kaynoodle37/50-US-States-game.git
cd 50-US-States-game
open index.html   # macOS
# or just double-click index.html in your file explorer
```

---

## License

MIT
