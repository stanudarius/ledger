# Ledger

> A stock research companion that brings fundamentals, price history, and market context into one clean interface.

**Live:** https://ledge.website

> **Disclaimer:** Ledger is a research and learning project. Nothing in it is financial advice.

## Scorecard validation

In a fixed cohort of 10 liquid US stocks over 4 years (48 months), Q5 compounded at 7.48% and Q1 at 15.68% annualized after 10 bps per side. The monthly rebalanced Q5-minus-Q1 spread returned **−8.58% annualized**, with **−0.369 Sharpe**. Mean monthly Spearman IC was **0.0479** (three-lag HAC t = **1.13**).

A walk-forward experiment learns the composite weights from completed holding periods. After 24 training months, adaptive weights returned −17.60% annualized versus −18.01% for fixed weights over the same 23 evaluation months at 10 bps per side. Mean monthly rank correlation was −0.0091. The live score retains the fixed weights. Run `npm --prefix backtest run calibrate` to reproduce the comparison.

```mermaid
flowchart LR
  SEC[As-filed annual fundamentals] --> Date[Filing-date cutoff]
  Date --> Score[Shared Ledger scoring functions]
  Price[Prior-session prices and trailing dividends] --> Score
  Score --> Rank[Monthly quintiles]
  Rank --> Costs[Drift-aware trading costs]
  Costs --> Output[Returns, risk, IC and charts]
```

With Node 24 or later, run `npm ci`, `npm test` and `npm run backtest`. The last command reads the committed input snapshots and regenerates every CSV and chart offline. The scorecard tests cover 100% of scoring lines, statements, functions and branches. The zero-revenue provider test is also included. Coverage is scoped to the production score module.

[Methodology and limitations](METHODOLOGY.md) · [Per-quintile and benchmark statistics](backtest/results/summary.csv) · [Monthly returns and turnover](backtest/results/monthly.csv) · [Monthly IC](backtest/results/ic.csv) · [Per-stock signals and filing dates](backtest/results/scores.csv)

![Wealth by score quintile at 10 basis points per side](backtest/results/quintiles.svg)
![Long-short spread, equal-weight cohort and SPY](backtest/results/benchmarks.svg)

The app serves the same research note at `/methodology`. The frozen filings originate in the [SEC Financial Statement Data Sets](https://www.sec.gov/dera/data/financial-statement-data-sets.html) via a [versioned parquet mirror](https://huggingface.co/datasets/syncster-data/economic-data/tree/10990903244941e14a354db9882057f32968a2a7/sec/financial_statements). Daily prices and corporate actions come from Yahoo Finance's chart endpoint. The optional snapshot acquisition script documents the extraction and requires Python with DuckDB. Refreshing vendor data can produce a new vintage.

![Ledger methodology page](docs/methodology.png)
![Ledger methodology results](docs/results.png)

## What it does

Ledger helps you inspect a company's financial health, compare tickers side by side, and maintain a lightweight watchlist.

## Highlights

- **Ticker pages** — price charts, income statement, balance sheet, cash flow, ratios, historical trends, dividends, ownership, and upcoming events
- **Scorecards** — transparent 0–100 scores based on fundamentals and analyst ratings; see src/lib/scoring/index.ts
- **AI analysis** — optional written company analysis through OpenRouter
- **Compare** — evaluate multiple tickers side by side
- **Discover** — browse and filter a stock universe
- **Watchlist** — browser-persistent watchlist with no account required
- **Market pulse** — sector heatmap refreshed every five minutes

## Tech stack

Next.js 16 (App Router, Server Actions) · React 19 · Tailwind CSS 4 · shadcn/ui · Recharts · OpenAI SDK pointed at OpenRouter

Market data is isolated behind a DataProvider interface under src/lib/providers, so the UI is not tightly coupled to a single market-data source.

## Getting started

    npm install

Optional: create a .env file in the project root to enable AI analysis:

    OPENROUTER_API_KEY=your_key_here

Start the development server:

    npm run dev

Then open http://localhost:3000.

## Scripts

| Command | Purpose |
| --- | --- |
| npm run dev | Start the development server |
| npm run build | Create the production build |
| npm start | Serve the production build |
| npm run lint | Run ESLint |

## Project structure

    src/
      app/          home, ticker, compare, discover, watchlist, market pulse
      actions/      server actions for analysis and preferences
      components/   reusable UI building blocks
      lib/          data providers, scoring, indicators, formatting
