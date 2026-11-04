// The Research Library: documented, citable strategy ideas, each wired to a runnable implementation.
// Prose is original. Every entry states whether our rules follow the source directly or adapt it
// (e.g. a cross-sectional finding turned into a single-instrument rule), so nothing overclaims.

import { all, any, cond, ind, none, price, val } from "@/engine/templates";
import type { BacktestSettings, CalendarField, MarketRef, Operand, StrategyDoc, VisualStrategy } from "@/engine/types";

export type LibraryCategory = "Trend & momentum" | "Mean reversion" | "Seasonality" | "Volatility" | "Breakout";
export type AssetClass = "Equities" | "Crypto" | "Commodities" | "FX";
export type Evidence = "Peer-reviewed" | "Practitioner";

export interface LibrarySource {
  authors: string;
  year: number;
  title: string;
  venue: string;
  kind: "paper" | "book";
}

export interface LibraryMarket extends MarketRef {
  label: string;
}

export interface LibraryEntry {
  id: string;
  name: string;
  category: LibraryCategory;
  assetClasses: AssetClass[];
  rebalancing: "Daily" | "Monthly" | "Seasonal";
  holding: string;
  complexity: 1 | 2 | 3;
  evidence: Evidence;
  /** "Direct": rules follow the source. "Adapted": simplified or translated to one instrument. */
  implementation: "Direct" | "Adapted";
  keywords: string[];
  tagline: string;
  idea: string;
  why: string[];
  rules: string[];
  ourVersion: string;
  caveats: string[];
  sources: LibrarySource[];
  related: string[];
  doc: StrategyDoc;
  /** The first market is the default used for the screener statistics. */
  markets: LibraryMarket[];
  settings?: Partial<BacktestSettings>;
}

const cal = (field: CalendarField): Operand => ({ kind: "calendar", field });
const highest = (period: number, offset = 1): Operand => ({ kind: "indicator", id: "highest", params: { period }, source: "high", offset });
const lowest = (period: number, offset = 1): Operand => ({ kind: "indicator", id: "lowest", params: { period }, source: "low", offset });
const visual = (v: Partial<VisualStrategy>): StrategyDoc => ({
  kind: "visual",
  visual: { longEntry: none(), longExit: none(), shortEntry: none(), shortExit: none(), risk: {}, ...v },
});

const SPY: LibraryMarket = { symbol: "SPY", source: "yahoo", interval: "1d", label: "S&P 500 (SPY)" };
const QQQ: LibraryMarket = { symbol: "QQQ", source: "yahoo", interval: "1d", label: "Nasdaq 100 (QQQ)" };
const NIFTY: LibraryMarket = { symbol: "^NSEI", source: "yahoo", interval: "1d", label: "NIFTY 50" };
const DAX: LibraryMarket = { symbol: "^GDAXI", source: "yahoo", interval: "1d", label: "DAX" };
const RUT: LibraryMarket = { symbol: "^RUT", source: "yahoo", interval: "1d", label: "Russell 2000" };
const GOLD: LibraryMarket = { symbol: "GC=F", source: "yahoo", interval: "1d", label: "Gold futures" };
const CRUDE: LibraryMarket = { symbol: "CL=F", source: "yahoo", interval: "1d", label: "Crude oil futures" };
const EURUSD: LibraryMarket = { symbol: "EURUSD=X", source: "yahoo", interval: "1d", label: "EUR/USD" };
const BTC: LibraryMarket = { symbol: "BTCUSDT", source: "binance", interval: "1d", label: "Bitcoin (BTC/USDT)" };
const ETH: LibraryMarket = { symbol: "ETHUSDT", source: "binance", interval: "1d", label: "Ether (ETH/USDT)" };

const MOP2012: LibrarySource = { authors: "Moskowitz, T. J., Ooi, Y. H. & Pedersen, L. H.", year: 2012, title: "Time Series Momentum", venue: "Journal of Financial Economics 104(2), 228–250", kind: "paper" };
const HOP2017: LibrarySource = { authors: "Hurst, B., Ooi, Y. H. & Pedersen, L. H.", year: 2017, title: "A Century of Evidence on Trend-Following Investing", venue: "Journal of Portfolio Management 44(1), 15–29", kind: "paper" };
const BLL1992: LibrarySource = { authors: "Brock, W., Lakonishok, J. & LeBaron, B.", year: 1992, title: "Simple Technical Trading Rules and the Stochastic Properties of Stock Returns", venue: "Journal of Finance 47(5), 1731–1764", kind: "paper" };
const STW1999: LibrarySource = { authors: "Sullivan, R., Timmermann, A. & White, H.", year: 1999, title: "Data-Snooping, Technical Trading Rule Performance, and the Bootstrap", venue: "Journal of Finance 54(5), 1647–1691", kind: "paper" };
const CONNORS: LibrarySource = { authors: "Connors, L. & Alvarez, C.", year: 2008, title: "Short Term Trading Strategies That Work", venue: "TradingMarkets Publishing", kind: "book" };
const JEGADEESH1990: LibrarySource = { authors: "Jegadeesh, N.", year: 1990, title: "Evidence of Predictable Behavior of Security Returns", venue: "Journal of Finance 45(3), 881–898", kind: "paper" };
const LEHMANN1990: LibrarySource = { authors: "Lehmann, B. N.", year: 1990, title: "Fads, Martingales, and Market Efficiency", venue: "Quarterly Journal of Economics 105(1), 1–28", kind: "paper" };

export const LIBRARY: LibraryEntry[] = [
  // --- Trend & momentum ------------------------------------------------------------
  {
    id: "time-series-momentum",
    name: "Time-Series Momentum (12-month)",
    category: "Trend & momentum",
    assetClasses: ["Equities", "Commodities", "FX", "Crypto"],
    rebalancing: "Daily",
    holding: "Months",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Adapted",
    keywords: ["momentum", "trend following", "absolute momentum", "managed futures"],
    tagline: "Own a market only while its past-year return is positive.",
    idea:
      "An asset's own return over the past year tends to predict its return over the next month. The effect shows up in equity indices, bonds, currencies and commodities. It is the core of what managed-futures (CTA) funds do.",
    why: [
      "Investors under-react to news at first, so prices adjust over weeks and months, not instantly.",
      "Later, trend-chasing flows and hedging push prices further in the same direction.",
      "The strategy pays off most in long bear markets, when it is out of the market or short. That's why practitioners call it 'crisis alpha'.",
    ],
    rules: ["At each close, compute the market's return over the past 252 trading days (≈ 12 months).", "If it is positive, be long. If it turns negative, exit to cash."],
    ourVersion:
      "The paper trades each market long or short and scales positions to equal volatility across many futures. Our version runs on one market, long-only and fully invested while the signal is positive. Switch direction to “Both” in the Lab to add the short side.",
    caveats: [
      "Whipsaws in sideways markets: many small losses while the 12-month return hovers around zero.",
      "Signals are slow. Expect to give back a chunk of each trend before exiting.",
      "Diversification across many markets matters a lot in the original research. A single market is much noisier.",
    ],
    sources: [MOP2012, HOP2017],
    related: ["faber-timing", "ma-crossover", "crypto-trend"],
    doc: visual({
      longEntry: all(cond(ind("roc", { period: 252 }), "above", val(0))),
      longExit: all(cond(ind("roc", { period: 252 }), "below", val(0))),
    }),
    markets: [SPY, GOLD, CRUDE, EURUSD, NIFTY, BTC],
  },
  {
    id: "faber-timing",
    name: "10-Month Moving-Average Timing",
    category: "Trend & momentum",
    assetClasses: ["Equities", "Commodities"],
    rebalancing: "Monthly",
    holding: "Months",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Direct",
    keywords: ["tactical asset allocation", "market timing", "moving average", "monthly"],
    tagline: "Check once a month: above the 10-month average, invest; below it, step aside.",
    idea:
      "Hold an asset only when its month-end price is above its 10-month simple moving average, and only check the signal once a month. On a century of US stock data, the rule kept equity-like returns with much smaller drawdowns, mainly by sitting out the worst bear markets.",
    why: [
      "Major bear markets tend to unfold slowly enough for a monthly trend filter to step aside.",
      "Checking only at month end cuts the number of false signals compared with a daily rule.",
    ],
    rules: [
      "On the last trading day of each month, compare the close with its 10-month (≈ 210 trading-day) simple moving average.",
      "Above the average: be long. Below it: move to cash.",
      "Ignore crossings during the month.",
    ],
    ourVersion:
      "We use a 210-day average of daily closes in place of a 10-month average of month-end closes, and read “last trading day” as the last weekday of the month. The two are close but not identical.",
    caveats: [
      "Late by design: it gives up the first part of every rebound.",
      "In V-shaped crashes (e.g. 2020) it can sell near the bottom and buy back higher.",
      "Cash earns nothing in this backtest. The original study counts interest on cash.",
    ],
    sources: [{ authors: "Faber, M. T.", year: 2007, title: "A Quantitative Approach to Tactical Asset Allocation", venue: "Journal of Wealth Management 9(4), 69–79", kind: "paper" }],
    related: ["time-series-momentum", "ma-crossover", "halloween"],
    doc: visual({
      longEntry: all(cond(price("close"), "above", ind("sma", { period: 210 })), cond(cal("weekdaysLeftInMonth"), "equals", val(0))),
      longExit: all(cond(price("close"), "below", ind("sma", { period: 210 })), cond(cal("weekdaysLeftInMonth"), "equals", val(0))),
    }),
    markets: [SPY, QQQ, NIFTY, DAX, GOLD],
  },
  {
    id: "ma-crossover",
    name: "Moving-Average Crossover (50/200)",
    category: "Trend & momentum",
    assetClasses: ["Equities", "Commodities", "Crypto"],
    rebalancing: "Daily",
    holding: "Months",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Direct",
    keywords: ["golden cross", "technical analysis", "trend following", "moving average"],
    tagline: "The golden cross: long while the 50-day average is above the 200-day.",
    idea:
      "Brock, Lakonishok and LeBaron tested simple moving-average rules on about 90 years of the Dow Jones index. Days with buy signals had clearly higher returns, and lower volatility, than days with sell signals. It became the classic academic test of technical analysis.",
    why: [
      "Like time-series momentum, it profits from prices trending after slow information diffusion.",
      "Comparing two averages reacts more smoothly than price against one average, so it gives fewer whipsaws.",
    ],
    rules: ["Go long when the 50-day SMA crosses above the 200-day SMA.", "Exit when it crosses back below."],
    ourVersion: "This is one of the rule variants in the 1992 paper (they tested several fast/slow pairs). We include costs and next-day-open fills, which the paper did not.",
    caveats: [
      "Sullivan, Timmermann and White (1999) corrected for the many rules people have tried. The best rules then stopped working in later years.",
      "The edge has weakened a lot since the late 1980s in US large caps. Test it on other markets and decades before relying on it.",
    ],
    sources: [BLL1992, STW1999],
    related: ["time-series-momentum", "faber-timing", "range-breakout"],
    doc: visual({
      longEntry: all(cond(ind("sma", { period: 50 }), "crossesAbove", ind("sma", { period: 200 }))),
      longExit: all(cond(ind("sma", { period: 50 }), "crossesBelow", ind("sma", { period: 200 }))),
    }),
    markets: [SPY, NIFTY, GOLD, BTC],
  },
  {
    id: "crypto-trend",
    name: "Crypto Trend (4-week momentum)",
    category: "Trend & momentum",
    assetClasses: ["Crypto"],
    rebalancing: "Daily",
    holding: "Weeks",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Adapted",
    keywords: ["bitcoin", "crypto", "time-series momentum", "investor attention"],
    tagline: "Hold bitcoin while its past four weeks are up; sit in cash otherwise.",
    idea:
      "Research on cryptocurrency returns finds strong time-series momentum: recent weekly returns predict returns over the following weeks. Technical signals built from moving averages also help forecast bitcoin. One explanation is that hard-to-value assets leave investors relying on price trends to learn.",
    why: [
      "No cash flows to anchor value means price trends carry more information than usual.",
      "Investor attention (searches, social media) amplifies moves in both directions.",
      "Large, persistent drawdowns (−70% and worse) are exactly what a trend filter is built to avoid.",
    ],
    rules: ["Each day, compute the 28-day rate of change.", "Positive: hold the coin. Negative: exit to cash (stablecoin)."],
    ourVersion:
      "The papers document predictability across several horizons and coins. We pick one horizon (4 weeks) and one coin as a clean starting point. Use the Robustness tab to see how sensitive the result is to that choice.",
    caveats: [
      "Crypto history is short (2017+ on Binance), so the sample covers only a few full cycles.",
      "Crypto trades 24/7: daily bars close at 00:00 UTC, not at an exchange close.",
    ],
    sources: [
      { authors: "Liu, Y. & Tsyvinski, A.", year: 2021, title: "Risks and Returns of Cryptocurrency", venue: "Review of Financial Studies 34(6), 2689–2727", kind: "paper" },
      { authors: "Detzel, A., Liu, H., Strauss, J., Zhou, G. & Zhu, Y.", year: 2021, title: "Learning and Predictability via Technical Analysis: Evidence from Bitcoin and Stocks with Hard-to-Value Fundamentals", venue: "Financial Management 50(1), 107–137", kind: "paper" },
    ],
    related: ["time-series-momentum", "range-breakout", "volatility-regime"],
    doc: visual({
      longEntry: all(cond(ind("roc", { period: 28 }), "above", val(0))),
      longExit: all(cond(ind("roc", { period: 28 }), "below", val(0))),
    }),
    markets: [BTC, ETH, { symbol: "SOLUSDT", source: "binance", interval: "1d", label: "Solana (SOL/USDT)" }],
  },

  // --- Breakout ------------------------------------------------------------------------
  {
    id: "range-breakout",
    name: "Trading-Range Breakout (50-day)",
    category: "Breakout",
    assetClasses: ["Equities", "Commodities", "Crypto"],
    rebalancing: "Daily",
    holding: "Weeks to months",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Adapted",
    keywords: ["support and resistance", "breakout", "channel", "technical analysis"],
    tagline: "Buy a close above the prior 50-day high; exit below the prior 50-day low.",
    idea:
      "Alongside moving averages, Brock, Lakonishok and LeBaron tested 'trading-range break' rules. Buy when price rises above its recent high (resistance) and sell when it falls below its recent low (support). Buy signals were followed by above-average returns.",
    why: [
      "A new multi-week high means the buyers have absorbed all the supply at lower prices.",
      "Stop orders and trend followers cluster around obvious highs and lows, which adds fuel to breakouts.",
    ],
    rules: ["Go long when the close rises above the highest high of the previous 50 days.", "Exit when the close falls below the lowest low of the previous 50 days."],
    ourVersion:
      "The paper held positions for a fixed 10 days or until the opposite signal. We hold until the opposite breakout, the same as a 50-day Donchian channel. Lower the exit lookback to get out sooner.",
    caveats: ["Most breakouts fail. Returns come from a few large trends, so win rates are low.", "The same data-snooping warning as for moving-average rules applies."],
    sources: [BLL1992, STW1999],
    related: ["turtle-breakout", "ma-crossover", "time-series-momentum"],
    doc: visual({
      longEntry: all(cond(price("close"), "crossesAbove", highest(50))),
      longExit: all(cond(price("close"), "crossesBelow", lowest(50))),
    }),
    markets: [SPY, GOLD, CRUDE, BTC],
  },
  {
    id: "turtle-breakout",
    name: "Turtle Breakout (20/10, 2N stop)",
    category: "Breakout",
    assetClasses: ["Commodities", "Crypto", "FX"],
    rebalancing: "Daily",
    holding: "Weeks",
    complexity: 2,
    evidence: "Practitioner",
    implementation: "Adapted",
    keywords: ["turtles", "donchian", "futures", "trend following", "ATR stop"],
    tagline: "The Turtle Traders' System 1: 20-day breakout in, 10-day breakdown out.",
    idea:
      "In the 1980s Richard Dennis taught a group of novices, the 'Turtles', a complete mechanical trend-following system for futures. System 1 enters on a 20-day breakout, exits on a 10-day breakdown, and caps risk with a stop two 'N' (ATR) below the entry.",
    why: [
      "Futures trends (energy, metals, currencies) can run for months on supply and demand shocks.",
      "Small, fixed-risk losses with occasional large winners create positively skewed returns.",
    ],
    rules: [
      "Buy when the close exceeds the highest high of the previous 20 days.",
      "Exit when the close falls below the lowest low of the previous 10 days.",
      "Protective stop at 2 × ATR(20) below the entry price.",
    ],
    ourVersion:
      "The original also used position sizing by volatility units, pyramiding up to 4 units, a filter that skipped the next breakout after a winner, and a 55-day fallback system. We run the core entry/exit/stop on one market at full size.",
    caveats: ["Designed for a diversified futures portfolio. On a single market, results depend heavily on that market's trendiness.", "Long losing streaks are normal and psychologically hard to sit through."],
    sources: [{ authors: "Faith, C. M.", year: 2007, title: "Way of the Turtle", venue: "McGraw-Hill", kind: "book" }],
    related: ["range-breakout", "time-series-momentum", "crypto-trend"],
    doc: visual({
      longEntry: all(cond(price("close"), "crossesAbove", highest(20))),
      longExit: all(cond(price("close"), "crossesBelow", lowest(10))),
      risk: { stopLoss: { type: "atr", value: 2, atrPeriod: 20 } },
    }),
    markets: [GOLD, CRUDE, EURUSD, BTC],
  },

  // --- Mean reversion ------------------------------------------------------------------
  {
    id: "rsi2-pullback",
    name: "RSI(2) Pullback in an Uptrend",
    category: "Mean reversion",
    assetClasses: ["Equities"],
    rebalancing: "Daily",
    holding: "Days",
    complexity: 1,
    evidence: "Practitioner",
    implementation: "Direct",
    keywords: ["short-term reversal", "RSI", "pullback", "index ETF"],
    tagline: "Buy sharp 1–3 day dips in stock indices that are above their 200-day average.",
    idea:
      "Stock indices in a long-term uptrend tend to bounce after short, sharp pullbacks. Academic work has documented short-term reversal in individual stocks since 1990. Connors and Alvarez popularised a simple index version: a 2-period RSI to spot oversold days, plus a 200-day trend filter.",
    why: [
      "Liquidity providers get paid for absorbing short-term selling pressure, and prices bounce once it passes.",
      "The trend filter keeps you out of dips that are the start of real bear markets.",
    ],
    rules: [
      "Only trade when the close is above its 200-day SMA.",
      "Buy when RSI(2) closes below 10.",
      "Sell when the close rises above its 5-day SMA.",
    ],
    ourVersion: "This follows the book's rules. The academic reversal papers study individual stocks ranked against each other, so they are background, not the source of these exact rules.",
    caveats: [
      "There is no stop-loss by design. Rare large losses can wipe out many small wins.",
      "Most trades last only a few days, so costs and slippage matter. Check the Trades tab.",
      "The rules became widely known after publication. Watch the most recent years in the Returns tab.",
    ],
    sources: [CONNORS, JEGADEESH1990, LEHMANN1990],
    related: ["double-sevens", "bollinger-reversion"],
    doc: visual({
      longEntry: all(cond(price("close"), "above", ind("sma", { period: 200 })), cond(ind("rsi", { period: 2 }), "below", val(10))),
      longExit: all(cond(price("close"), "above", ind("sma", { period: 5 }))),
    }),
    markets: [SPY, QQQ, NIFTY, DAX],
  },
  {
    id: "double-sevens",
    name: "Double Sevens",
    category: "Mean reversion",
    assetClasses: ["Equities"],
    rebalancing: "Daily",
    holding: "Days",
    complexity: 1,
    evidence: "Practitioner",
    implementation: "Direct",
    keywords: ["short-term reversal", "7-day low", "index ETF", "pullback"],
    tagline: "Buy a 7-day low above the 200-day average; sell at the next 7-day high.",
    idea: "This is a minimal pullback system for stock indices: buy when price closes at a 7-day low while the long-term trend is up, and sell when it makes a 7-day high. It shows how far very simple rules can go, and how fragile they can be.",
    why: ["The same short-term reversal effect as RSI(2): forced or emotional selling overshoots and then corrects.", "The trend filter skips dips in confirmed downtrends."],
    rules: [
      "Only trade when the close is above its 200-day SMA.",
      "Buy when the close is below the lowest low of the previous 7 days.",
      "Sell when the close is above the highest high of the previous 7 days.",
    ],
    ourVersion: "The book uses the 7-day lowest and highest close. We use the 7-day lowest low and highest high, which requires a slightly deeper pullback.",
    caveats: ["Few trades per year, so results rest on a small sample. Read the Monte Carlo panel.", "No stop-loss."],
    sources: [CONNORS],
    related: ["rsi2-pullback", "bollinger-reversion"],
    doc: visual({
      longEntry: all(cond(price("close"), "above", ind("sma", { period: 200 })), cond(price("close"), "below", lowest(7))),
      longExit: all(cond(price("close"), "above", highest(7))),
    }),
    markets: [SPY, QQQ, NIFTY],
  },
  {
    id: "bollinger-reversion",
    name: "Bollinger Band Reversion",
    category: "Mean reversion",
    assetClasses: ["Equities", "FX"],
    rebalancing: "Daily",
    holding: "Days to weeks",
    complexity: 1,
    evidence: "Practitioner",
    implementation: "Adapted",
    keywords: ["bollinger bands", "volatility bands", "oversold", "mean reversion"],
    tagline: "Buy a close below the lower band; take profit at the middle band.",
    idea:
      "Bollinger Bands put a band two standard deviations above and below a 20-day average, so the bands widen and narrow with volatility. A close outside the lower band is statistically stretched. In range-bound markets, price often reverts toward the average.",
    why: ["Volatility-scaled bands adapt the 'oversold' threshold to the current regime.", "Range-bound markets and currency pairs often mean-revert over days to weeks."],
    rules: ["Buy when the close falls below the lower band (20-day SMA − 2 standard deviations).", "Exit when the close crosses above the middle band (the 20-day SMA)."],
    ourVersion:
      "John Bollinger himself presents the bands as a framework, not a stand-alone system, and he suggests confirming signals with other indicators. This is the common textbook reading, with no trend filter, so it buys dips in downtrends too.",
    caveats: ["In strong downtrends price can 'walk the band' lower for weeks, so add a trend filter or a stop.", "Very sensitive to the market chosen. Compare a trending stock with a currency pair."],
    sources: [{ authors: "Bollinger, J.", year: 2001, title: "Bollinger on Bollinger Bands", venue: "McGraw-Hill", kind: "book" }],
    related: ["rsi2-pullback", "double-sevens", "volatility-regime"],
    doc: visual({
      longEntry: all(cond(price("close"), "below", ind("bbands", { period: 20, mult: 2 }, "lower"))),
      longExit: all(cond(price("close"), "crossesAbove", ind("bbands", { period: 20, mult: 2 }, "middle"))),
    }),
    markets: [SPY, EURUSD, NIFTY],
  },

  // --- Seasonality -----------------------------------------------------------------------
  {
    id: "turn-of-month",
    name: "Turn-of-the-Month Effect",
    category: "Seasonality",
    assetClasses: ["Equities"],
    rebalancing: "Monthly",
    holding: "4 days",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Direct",
    keywords: ["calendar anomaly", "month end", "pension flows", "seasonality"],
    tagline: "Be in stocks only from the last trading day of the month to the third trading day of the next.",
    idea:
      "Stock returns cluster around the turn of each month. Studies spanning about 90 years of the Dow, and later dozens of countries, found that the last trading day of a month plus the first few days of the next account for a large share of total equity returns. You hold stocks for only about 20% of trading days.",
    why: [
      "Salaries, pension contributions and fund inflows arrive around month end and get invested in the following days.",
      "Window dressing and portfolio rebalancing by institutions cluster at month end.",
    ],
    rules: ["Buy so you are in the market from the open of the last trading day of the month.", "Exit at the open of the 4th trading day of the new month (after holding days −1 to +3)."],
    ourVersion:
      "Signals fill at the next open. We signal at the close of the second-to-last weekday (filled the next morning) and exit after the close of the 3rd trading day. Month-end is computed from weekdays, so an exchange holiday can shift the entry by a day.",
    caveats: [
      "Out of the market about 80% of the time. Total returns usually trail buy-and-hold, but return per day invested is the point.",
      "Many round trips per year, so costs matter. Try 0.02% commission for a low-cost broker.",
    ],
    sources: [
      { authors: "Ariel, R. A.", year: 1987, title: "A Monthly Effect in Stock Returns", venue: "Journal of Financial Economics 18(1), 161–174", kind: "paper" },
      { authors: "Lakonishok, J. & Smidt, S.", year: 1988, title: "Are Seasonal Anomalies Real? A Ninety-Year Perspective", venue: "Review of Financial Studies 1(4), 403–425", kind: "paper" },
      { authors: "McConnell, J. J. & Xu, W.", year: 2008, title: "Equity Returns at the Turn of the Month", venue: "Financial Analysts Journal 64(2), 49–64", kind: "paper" },
    ],
    related: ["halloween", "january-small-caps", "faber-timing"],
    doc: visual({
      longEntry: all(cond(cal("weekdaysLeftInMonth"), "below", val(2))),
      longExit: all(cond(cal("tradingDayOfMonth"), "equals", val(3))),
    }),
    markets: [SPY, QQQ, NIFTY, DAX],
  },
  {
    id: "halloween",
    name: "Halloween Indicator (Sell in May)",
    category: "Seasonality",
    assetClasses: ["Equities"],
    rebalancing: "Seasonal",
    holding: "6 months",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Direct",
    keywords: ["sell in may", "calendar anomaly", "seasonality", "summer"],
    tagline: "Hold stocks from November through April; sit out May to October.",
    idea:
      "'Sell in May and go away' is an old market saying. Bouman and Jacobsen tested it formally and found November–April returns well above May–October returns in most of the 37 markets they studied. In many, the summer half barely beat cash.",
    why: [
      "The paper links it to summer vacations: less trading and lower risk appetite over the summer months.",
      "No single explanation is accepted. The authors themselves call it a puzzle.",
    ],
    rules: ["Be long from the start of November to the end of April.", "Be in cash from May to October."],
    ourVersion: "Because signals fill at the next open, entries and exits happen on the second trading day of November and May.",
    caveats: ["Only two trades a year. A few decades of data give a small sample, so use the robustness tools.", "Summer returns are often positive, just smaller, so you give up some return to cut risk."],
    sources: [{ authors: "Bouman, S. & Jacobsen, B.", year: 2002, title: "The Halloween Indicator, “Sell in May and Go Away”: Another Puzzle", venue: "American Economic Review 92(5), 1618–1635", kind: "paper" }],
    related: ["turn-of-month", "january-small-caps", "faber-timing"],
    doc: visual({
      longEntry: any(cond(cal("month"), "above", val(10)), cond(cal("month"), "below", val(5))),
      longExit: all(cond(cal("month"), "above", val(4)), cond(cal("month"), "below", val(11))),
    }),
    markets: [SPY, DAX, NIFTY, { symbol: "^FTSE", source: "yahoo", interval: "1d", label: "FTSE 100" }],
  },
  {
    id: "january-small-caps",
    name: "January Effect in Small Caps",
    category: "Seasonality",
    assetClasses: ["Equities"],
    rebalancing: "Seasonal",
    holding: "1 month",
    complexity: 1,
    evidence: "Peer-reviewed",
    implementation: "Adapted",
    keywords: ["january effect", "size effect", "tax-loss selling", "small caps"],
    tagline: "Hold small-cap stocks during January only.",
    idea:
      "Stock returns were historically unusually high in January. Keim then showed that much of the small-firm premium was earned in January, especially in its first trading days. The leading explanation is tax-loss selling in December, which pushes beaten-down small stocks lower, followed by a rebound in January.",
    why: ["Year-end tax-loss selling temporarily depresses small, illiquid stocks.", "Institutional window dressing before year end and fresh inflows in January."],
    rules: ["Buy small-cap stocks on the first trading day of January.", "Sell on the first trading day of February."],
    ourVersion: "The papers study portfolios of individual small stocks. We use a small-cap index (Russell 2000) instead. Entries fill at the open of the first January session and exits at the open of the first February session.",
    caveats: ["The effect has faded a lot since it became widely known. Compare recent years with older ones in the Returns tab.", "One trade a year gives a very small sample."],
    sources: [
      { authors: "Rozeff, M. S. & Kinney, W. R.", year: 1976, title: "Capital Market Seasonality: The Case of Stock Returns", venue: "Journal of Financial Economics 3(4), 379–402", kind: "paper" },
      { authors: "Keim, D. B.", year: 1983, title: "Size-Related Anomalies and Stock Return Seasonality: Further Empirical Evidence", venue: "Journal of Financial Economics 12(1), 13–32", kind: "paper" },
    ],
    related: ["halloween", "turn-of-month"],
    doc: visual({
      longEntry: all(cond(cal("month"), "equals", val(12)), cond(cal("weekdaysLeftInMonth"), "equals", val(0))),
      longExit: all(cond(cal("month"), "equals", val(1)), cond(cal("weekdaysLeftInMonth"), "equals", val(0))),
    }),
    markets: [RUT, { symbol: "IWM", source: "yahoo", interval: "1d", label: "Russell 2000 ETF (IWM)" }, SPY],
  },

  // --- Volatility ----------------------------------------------------------------------
  {
    id: "volatility-regime",
    name: "Volatility Regime Filter",
    category: "Volatility",
    assetClasses: ["Equities", "Crypto"],
    rebalancing: "Daily",
    holding: "Weeks to months",
    complexity: 2,
    evidence: "Peer-reviewed",
    implementation: "Adapted",
    keywords: ["volatility timing", "risk management", "realised volatility", "volatility-managed"],
    tagline: "Stay invested while volatility is calm; step aside when it spikes above normal.",
    idea:
      "Moreira and Muir showed that cutting exposure when recent volatility is high, and raising it when volatility is low, improved the Sharpe ratio of the market and of several factors. Volatility is persistent and forecastable, but expected returns don't rise enough during turbulent periods to pay for the extra risk.",
    why: [
      "Volatility clusters: a volatile month is usually followed by another one.",
      "Expected returns don't rise in proportion to risk, so turbulent periods offer poor reward per unit of risk.",
    ],
    rules: [
      "Measure 20-day realised volatility of daily log returns and its own 252-day average.",
      "Be long while recent volatility is below its average.",
      "Exit when recent volatility rises 25% above its average. The gap between the two thresholds avoids constant flipping.",
    ],
    ourVersion:
      "The paper scales exposure continuously (inversely to variance) and rebalances monthly. Our engine holds one position at a time, so this is a binary in-or-out simplification, written in code so you can see and edit every step.",
    caveats: ["Out-of-sample studies disagree on how much of the benefit survives realistic costs and leverage limits.", "Sudden crashes from calm conditions (low volatility) aren't avoided."],
    sources: [{ authors: "Moreira, A. & Muir, T.", year: 2017, title: "Volatility-Managed Portfolios", venue: "Journal of Finance 72(4), 1611–1644", kind: "paper" }],
    related: ["time-series-momentum", "faber-timing", "bollinger-reversion"],
    doc: {
      kind: "code",
      code: `// Volatility regime filter: a binary simplification of volatility-managed exposure
// (Moreira & Muir, 2017). In while realised volatility is calm, out when it spikes.
const params = { shortVol: 20, longVol: 252, exitRatio: 1.25 };

function init({ data, ta, params }) {
  const n = data.close.length;
  const ret = new Float64Array(n);
  for (let i = 1; i < n; i++) ret[i] = Math.log(data.close[i] / data.close[i - 1]);
  const vol = ta.stdev(ret, params.shortVol); // recent realised volatility (per day)
  const normal = ta.sma(vol, params.longVol); // its own one-year average
  return { vol, normal };
}

function onBar({ ind, position, buy, exit, last }) {
  const v = last(ind.vol), avg = last(ind.normal);
  if (!(v > 0) || !(avg > 0)) return; // still warming up
  if (position.side === "flat" && v < avg) buy();
  else if (position.side === "long" && v > avg * params.exitRatio) exit();
}
`,
    },
    markets: [SPY, QQQ, NIFTY, BTC],
  },

  // --- Practitioner classics -----------------------------------------------------------
  {
    id: "macd-crossover",
    name: "MACD Signal-Line Crossover",
    category: "Trend & momentum",
    assetClasses: ["Equities", "Crypto"],
    rebalancing: "Daily",
    holding: "Weeks",
    complexity: 1,
    evidence: "Practitioner",
    implementation: "Direct",
    keywords: ["MACD", "momentum oscillator", "technical analysis"],
    tagline: "Long when the MACD line crosses above its signal line, out on the cross below.",
    idea:
      "Gerald Appel's MACD (moving average convergence/divergence) measures the gap between a 12- and 26-period EMA, with a 9-period EMA of that gap as the signal line. Crossovers of the two lines are one of the most widely used momentum signals.",
    why: ["Rising MACD means short-term momentum is accelerating relative to the longer trend.", "EMAs react faster than simple averages, so signals arrive earlier at the cost of more noise."],
    rules: ["Buy when the MACD line (12, 26) crosses above its 9-period signal line.", "Exit when it crosses back below."],
    ourVersion: "This is the standard signal-line crossover, long-only. Appel's book also discusses divergences and zero-line filters, which you can add in the Visual builder.",
    caveats: ["Very frequent signals in choppy markets. Compare trade count and costs with the slower trend rules.", "No peer-reviewed evidence that it works on its own. Treat it as a teaching baseline."],
    sources: [{ authors: "Appel, G.", year: 2005, title: "Technical Analysis: Power Tools for Active Investors", venue: "FT Prentice Hall", kind: "book" }],
    related: ["ma-crossover", "adx-trend", "time-series-momentum"],
    doc: visual({
      longEntry: all(cond(ind("macd", { fast: 12, slow: 26, signal: 9 }, "macd"), "crossesAbove", ind("macd", { fast: 12, slow: 26, signal: 9 }, "signal"))),
      longExit: all(cond(ind("macd", { fast: 12, slow: 26, signal: 9 }, "macd"), "crossesBelow", ind("macd", { fast: 12, slow: 26, signal: 9 }, "signal"))),
    }),
    markets: [SPY, BTC, NIFTY],
  },
  {
    id: "adx-trend",
    name: "ADX Directional Trend",
    category: "Trend & momentum",
    assetClasses: ["Commodities", "Equities", "Crypto"],
    rebalancing: "Daily",
    holding: "Weeks",
    complexity: 2,
    evidence: "Practitioner",
    implementation: "Adapted",
    keywords: ["ADX", "DMI", "Wilder", "trend strength"],
    tagline: "Trade only strong trends: ADX above 25 with +DI above −DI.",
    idea:
      "J. Welles Wilder introduced the Directional Movement Index together with RSI, ATR and Parabolic SAR. ADX measures trend strength regardless of direction. +DI and −DI show which side is in control. Requiring a strong ADX filters out trendless chop.",
    why: ["Trend-following loses money in ranges. A strength filter tries to trade only when trends are present.", "Wilder's smoothing makes the indicator stable but slow."],
    rules: ["Buy when ADX(14) is above 25 and +DI is above −DI.", "Exit when +DI falls below −DI."],
    ourVersion: "Wilder's original system used the DMI crossover with an 'extreme point' stop. We keep the crossover and the common ADX > 25 strength filter.",
    caveats: ["ADX lags. By the time it exceeds 25, part of the trend has passed.", "The threshold of 25 is a convention, not an optimised value. Sweep it in the Robustness tab."],
    sources: [{ authors: "Wilder, J. W.", year: 1978, title: "New Concepts in Technical Trading Systems", venue: "Trend Research", kind: "book" }],
    related: ["macd-crossover", "turtle-breakout", "ma-crossover"],
    doc: visual({
      longEntry: all(cond(ind("adx", { period: 14 }, "adx"), "above", val(25)), cond(ind("adx", { period: 14 }, "plusDI"), "above", ind("adx", { period: 14 }, "minusDI"))),
      longExit: all(cond(ind("adx", { period: 14 }, "plusDI"), "below", ind("adx", { period: 14 }, "minusDI"))),
    }),
    markets: [GOLD, CRUDE, SPY, BTC],
  },
];

export const LIBRARY_MAP: Record<string, LibraryEntry> = Object.fromEntries(LIBRARY.map((e) => [e.id, e]));

export const LIBRARY_CATEGORIES: LibraryCategory[] = ["Trend & momentum", "Breakout", "Mean reversion", "Seasonality", "Volatility"];
export const ASSET_CLASSES: AssetClass[] = ["Equities", "Commodities", "FX", "Crypto"];

/** Shared reading list shown on the Library page. */
export const METHOD_SOURCES: LibrarySource[] = [
  { authors: "McLean, R. D. & Pontiff, J.", year: 2016, title: "Does Academic Research Destroy Stock Return Predictability?", venue: "Journal of Finance 71(1), 5–32", kind: "paper" },
  { authors: "Harvey, C. R., Liu, Y. & Zhu, H.", year: 2016, title: "… and the Cross-Section of Expected Returns", venue: "Review of Financial Studies 29(1), 5–68", kind: "paper" },
];

/** "Moskowitz et al. (2012)", "Bouman & Jacobsen (2002)", "Faith (2007)". */
export function shortCite(s: LibrarySource): string {
  const names = [...s.authors.matchAll(/([A-Z][\p{L}'-]+), (?:[A-Z]\.\s?)+/gu)].map((m) => m[1]);
  const who = names.length > 2 ? `${names[0]} et al.` : names.length ? names.join(" & ") : s.authors;
  return `${who} (${s.year})`;
}

export const scholarUrl = (s: LibrarySource) => `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${s.title}" ${s.authors.split(",")[0]}`)}`;

/** Lab link for an entry on one of its markets. Library backtests use the full available history. */
export function labHref(e: LibraryEntry, m: MarketRef = e.markets[0]) {
  return `/lab?library=${e.id}&symbol=${encodeURIComponent(m.symbol)}&source=${m.source}&interval=${m.interval}&range=max`;
}
