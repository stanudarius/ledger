# Scorecard methodology

Ten US stocks, 48 monthly holding periods, April 2020 to April 2024. At 10 basis points per side the top-minus-bottom portfolio compounded at −8.58% a year, with a Sharpe ratio of −0.369 and a maximum drawdown of 48.94%.

## How Ledger scores a stock

The composite rounds 40% Value, 35% Growth and 25% Quality. Each component clips its signals to the 0–100 range, averages over the eligible weights, and rounds. With no eligible inputs it returns 50.

Value weights P/E, P/B and analyst upside at 40%, 35% and 25%. Positive multiples receive 100 minus 2.5 times P/E or 8 times P/B. Analyst upside earns three points per percentage point. Negative multiples count as zero, as does zero P/E for a company with negative EPS.

Growth weights revenue growth and ROE at 55% and 45%, awarding 2.5 and 2 points per percentage point. Quality weights ROE, ROA, dividend yield and profitability at 30%, 25%, 25% and 20%. The first three earn 1.5, 5 and 4 points per percentage point. Positive P/E earns 60 profitability points. Zero ROE, ROA and P/B are skipped. Zero revenue growth and zero dividend yield receive zero points.

## Universe and timeline

The fixed research cohort is AXP, CAT, GS, JNJ, JPM, KO, MCD, MRK, PFE and XOM. These are retrospectively selected large US issuers. Each rebalance requires at least $10 million average daily dollar volume across that calendar month through its penultimate trading session. All ten qualified every month. Each quintile held two stocks.

The strategy observes prices and liquidity at the penultimate session close and trades at the final session close. A filing must predate the signal day. The next month's final adjusted close determines the holding return. Calendar-month labels in the output identify the starting rebalance. Alphabetical ticker order breaks score ties for portfolios. Spearman correlations use average ranks for ties.

## Historical inputs

The snapshot preserves SEC accession, filing date and fiscal period from Q1 Financial Statement Data Sets for 2020–2024. The engine selects the latest eligible annual 10-K from that snapshot. Growth compares two fiscal years in the same filing. Using the filing date prevents a December year-end number from entering a December portfolio before publication. Later quarterly results, amendments and intrayear updates are outside the reconstruction.

Year-end net income divided by reported equity or assets approximates ROE or ROA. Book value uses reported shares outstanding, with weighted-average shares as fallback. Consolidated equity including noncontrolling interests is the fallback equity measure. When diluted EPS is absent, income divided by available shares is the fallback. P/E and P/B use the signal-day price. The Yahoo snapshot supplies dividend events over the preceding 365 days and adjusted closes for returns. Split events restore the quoted price basis. Corporate actions between a filing and signal can still misalign share bases.

Historical analyst targets are unavailable in the frozen sources. The shared Value function redistributes that weight across eligible multiples. Revenue growth is unavailable in 16 of 50 annual filing comparisons, primarily among banks. The Growth component then uses eligible ROE alone, or defaults to 50 if ROE is also unavailable. A reported 0% revenue change still earns zero growth points and retains its weight. The resulting scores approximate historical Ledger readings.

## Portfolio accounting

Q1 is the lowest score and Q5 the highest. Each quintile and the equal-weight universe reset to equal weights monthly. SPY adjusted returns provide the market benchmark. The spread resets to +100% Q5 and −100% Q1 on one dollar of collateral, with 200% gross exposure. Idle cash, collateral income, short borrow and financing are assigned zero.

Traded notional is the sum of absolute target-minus-drifted weights, including initial entry. A complete one-way purchase costs 5, 10 or 20 basis points in the corresponding scenario. A sale and replacement purchase incur two sides. The engine deducts trading costs from monthly return and carries positions forward relative to ending net wealth. Results end at mark-to-market with no liquidation charge. Monthly turnover in the CSV is total traded notional divided by starting wealth.

## Results and uncertainty

At 10 bps per side, Q5 returned 7.48% annualized, Q1 15.68%, the equal-weight cohort 19.55% and SPY 16.36%. The rebalanced long-short strategy returned −8.28%, −8.58% and −9.19% annualized at 5, 10 and 20 bps per side. Its compounding differs from subtracting the two long-only CAGRs.

Monthly rank IC averaged 0.0479. Its t-statistic was 1.13 using a Newey–West long-run variance with three Bartlett-weighted lags. CAGR compounds monthly returns. Volatility uses the sample monthly standard deviation times the square root of 12. Sharpe uses a zero risk-free rate and the arithmetic monthly mean. Drawdown measures peak-to-trough loss at monthly marks.

## What this does not prove

A four-year retrospective sample of ten surviving issuers cannot establish broad stock-selection skill. Two names per quintile leave substantial issuer and sector concentration. All ten have continuous price histories. Excluding delisted or acquired firms from cohort selection introduces survivorship bias. This snapshot lacks the historical candidate population and delisting returns needed to quantify that effect. Neither the negative spread nor the positive mean IC establishes an outcome for a wider investable universe.

Adjusted prices are a later vendor vintage and may reflect corporate-action revisions. SEC extract corrections, missing tags, annual reporting cadence, omitted analyst estimates and fixed transaction costs also limit interpretation. The spread assumes available borrow and closing-auction fills. The CSVs preserve the exact observations used for independent inspection.
