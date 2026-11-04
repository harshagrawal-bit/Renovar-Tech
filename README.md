# Renovar Quant

A learning platform for algorithmic trading. Users can:

- take courses in the Academy;
- get a personalised roadmap;
- browse a research library of documented strategies, each with sources and a live backtest;
- build strategies without code, in JavaScript or by describing them in plain English;
- backtest them on free market data and read a full analysis report;
- publish their bots to the Community.

Everything runs on free data with no API keys.

## Quick start

Requires **Node 22.13+**. On this machine Node lives in `~/.local/node/bin`:

```bash
export PATH="$HOME/.local/node/bin:$PATH"
npm install
npm run dev          # http://localhost:3000. Rebuilds the engine bundle on change.
```

Production:

```bash
npm run build        # builds the engine runtimes into public/engine/, then next build
npm start            # next start, defaults to port 3000 (-- -p 3100 to change)
```

Checks:

```bash
npm test             # engine tests: indicator values, fills, costs, stops, metrics, Monte Carlo
npm run typecheck    # regenerates route types, then tsc
npm run lint
```

## What's inside

| Area | Route | Notes |
| --- | --- | --- |
| Academy | `/learn` | 6 courses, 34 lessons (Markdown + KaTeX) in `content/courses/`, with quizzes and "Open in Lab" cards |
| Roadmap | `/roadmap` | 5-question onboarding, then a personalised track with auto-checked milestones |
| Research Library | `/library` | 15 strategies from finance papers and trading classics (time-series momentum, turn-of-the-month, Sell in May, Turtle breakout, …). Each has the idea, rationale, rules, how our version differs, caveats and sources, labelled peer-reviewed or practitioner. A screener shows live engine stats, and every entry runs a full live report and opens in the Lab |
| Strategy Lab | `/lab` | Visual rule builder (indicators, price and calendar rules), JavaScript editor, plain-English assistant, 13 templates |
| Report | in the Lab | Overview, Returns, Trades, Risk and Monte Carlo, Robustness (parameter sweep, walk-forward, in/out-of-sample split, lookahead test), Verdict |
| Community | `/community` | Public bots. Anyone can re-run one live, fork it or like it. No-code bots are re-verified on the server before their stats are shown |
| Dashboard | `/dashboard` | Saved strategies, progress, milestones |

`docs/PLATFORM_SPEC.md` is the reference for the engine rules, the strategy formats and the code API.

### How the backtests stay honest

- **Fills:** signals fire at a bar's close and fill at the next bar's open, with commission (0.1%) and slippage (5 bps) by default.
- **Stops:**
  - Stops are checked intrabar.
  - A gap through the stop fills at the open.
  - If the stop and the target are both hit in the same bar, the stop counts first.
- **Indicators** are causal. A lookahead test in the report re-runs the strategy on truncated history to prove it.
- **Trusted engine:** all metrics come from `public/engine/worker.js`. User JavaScript runs in a sandboxed iframe and worker with no network access, and can only return buy/sell decisions.

## Market data

| Source | Covers | Limits |
| --- | --- | --- |
| Yahoo Finance (public chart endpoint) | Stocks, ETFs, indices, forex, futures. Split- and dividend-adjusted | Decades of daily data; 1h ≈ 2 years; 5m/15m ≈ 60 days |
| Binance (public klines) | Crypto spot (`BTCUSDT`, `ETHUSDT`, …) | Deep intraday history including 4h |

Responses are cached in SQLite. If a provider fails or rate-limits, the app serves the last cached copy.

**Known caveat:** Yahoo's endpoint is unofficial and rate-limits some IPs (HTTP 429). When there is no cached copy, the Lab says so and offers a one-click switch to a Binance market. During development this machine was rate-limited by Yahoo throughout, so stock backtests should be re-checked from a different network or server.

## Configuration (all optional)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_PATH` | `data/app.db` | SQLite file for users, strategies, progress and the price cache |
| `AI_BASE_URL` | unset | OpenAI-compatible endpoint for the assistant, e.g. a local Ollama at `http://localhost:11434/v1` |
| `AI_MODEL` | unset | Model name, e.g. `qwen2.5-coder:7b` |
| `AI_API_KEY` | unset | Only if your endpoint needs one |

Without the `AI_*` variables, the assistant uses a built-in offline parser. It understands indicators, levels, crossovers, stops, targets and time limits.

In production (`NODE_ENV=production`) the session cookie is marked `Secure`. Serve the app over HTTPS, or open it at `localhost`, or sign-in won't stick.

## Project layout

```
content/courses/      Academy lessons (Markdown) and course.json files
docs/PLATFORM_SPEC.md Engine, strategy-format and code-API contracts
scripts/              Engine bundler and dev runner
src/engine/           Backtester, indicators, metrics, Monte Carlo, robustness, templates, tests
src/app/              Next.js routes (App Router) and API handlers
src/components/       UI: lab, report, charts, academy, community, site chrome
src/lib/              Client hooks, server code (auth, db, market data), formatting
```

This project uses Next.js 16 with Cache Components. See `AGENTS.md` before changing routing or data fetching.

*Educational software. Backtests are simulations on historical data, not a guarantee of future results.*
