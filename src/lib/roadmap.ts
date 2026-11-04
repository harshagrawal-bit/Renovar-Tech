// Personalised learning roadmap: questionnaire → track → stages of lessons and hands-on milestones.

export interface Answers {
  experience: "new" | "some" | "experienced";
  coding: "none" | "some" | "fluent";
  goal: "learn" | "build" | "validate" | "share";
  markets: string[];
  hours: "1-2" | "3-5" | "6+";
}

export type TrackId = "foundations" | "builder" | "quant";

export interface Milestone {
  key: string;
  title: string;
  description: string;
  href: string;
}

export interface Stage {
  id: string;
  title: string;
  summary: string;
  lessons: string[]; // "course/lesson"
  milestones: Milestone[];
}

export interface Track {
  id: TrackId;
  title: string;
  tagline: string;
  stages: Stage[];
}

export const MILESTONES: Record<string, Milestone> = {
  first_backtest: { key: "first_backtest", title: "Run your first backtest", description: "Open a template in the Strategy Lab and run it.", href: "/lab?template=sma-crossover" },
  used_assistant: { key: "used_assistant", title: "Describe a strategy in plain English", description: "Use the Assistant tab to turn a sentence into rules.", href: "/lab?mode=assistant" },
  saved_strategy: { key: "saved_strategy", title: "Save a strategy of your own", description: "Change a rule, re-run, and save it to your library.", href: "/lab" },
  used_code: { key: "used_code", title: "Backtest a code strategy", description: "Run a JavaScript strategy with the Code editor.", href: "/lab?template=code-ema-atr" },
  ran_sweep: { key: "ran_sweep", title: "Run a parameter sweep", description: "Robustness tab → sweep a parameter and read the heatmap.", href: "/lab" },
  ran_walkforward: { key: "ran_walkforward", title: "Walk-forward test a strategy", description: "Check how parameters chosen on the past do on unseen data.", href: "/lab" },
  published: { key: "published", title: "Publish a bot to the Community", description: "Share a strategy with an honest description.", href: "/strategies" },
  forked: { key: "forked", title: "Fork and improve a community bot", description: "Clone someone's bot, test it, and make it yours.", href: "/community" },
};

const L = {
  algo: "market-foundations/what-is-algo-trading",
  candles: "market-foundations/candles-and-timeframes",
  costs: "market-foundations/orders-fills-and-costs",
  longShort: "market-foundations/long-short-and-leverage",
  markets: "market-foundations/market-types",
  ma: "indicators-decoded/moving-averages",
  rsi: "indicators-decoded/rsi-and-momentum",
  macd: "indicators-decoded/macd",
  vol: "indicators-decoded/volatility-atr-bollinger",
  adx: "indicators-decoded/trend-strength-adx-supertrend",
  volume: "indicators-decoded/volume-indicators",
  anatomy: "strategy-playbook/anatomy-of-a-strategy",
  trend: "strategy-playbook/trend-following",
  meanrev: "strategy-playbook/mean-reversion",
  breakout: "strategy-playbook/breakout-systems",
  filters: "strategy-playbook/regime-filters-and-confluence",
  exits: "strategy-playbook/exits-and-stops",
  engine: "backtesting-pro/how-a-backtest-engine-works",
  biases: "backtesting-pro/backtesting-biases",
  report: "backtesting-pro/reading-the-report",
  dd: "backtesting-pro/drawdowns-and-recovery",
  tradeStats: "backtesting-pro/trade-statistics",
  mc: "backtesting-pro/monte-carlo-and-randomness",
  wf: "backtesting-pro/overfitting-and-walk-forward",
  firstCode: "code-and-ai/your-first-code-strategy",
  taLib: "code-and-ai/the-ta-library",
  ordersCode: "code-and-ai/risk-and-orders-in-code",
  prompting: "code-and-ai/prompting-ai-for-strategies",
  debugging: "code-and-ai/debugging-and-lookahead",
  sizing: "risk-and-live-trading/position-sizing",
  ruin: "risk-and-live-trading/risk-of-ruin-and-psychology",
  paper: "risk-and-live-trading/from-backtest-to-paper-trading",
  portfolio: "risk-and-live-trading/portfolio-thinking",
  publish: "risk-and-live-trading/publishing-to-community",
};
const M = MILESTONES;

export const TRACKS: Record<TrackId, Track> = {
  foundations: {
    id: "foundations",
    title: "Foundations Track",
    tagline: "From zero to your first honest, validated strategy — no coding required.",
    stages: [
      { id: "learn", title: "Learn the market", summary: "How prices, orders and costs really work.", lessons: [L.algo, L.candles, L.costs, L.longShort, L.markets], milestones: [M.first_backtest] },
      { id: "indicators", title: "Read the indicators", summary: "The building blocks of almost every rule.", lessons: [L.ma, L.rsi, L.macd, L.vol], milestones: [M.used_assistant] },
      { id: "build", title: "Build a strategy", summary: "Turn an idea into precise entry, exit and risk rules.", lessons: [L.anatomy, L.trend, L.meanrev, L.exits], milestones: [M.saved_strategy] },
      { id: "validate", title: "Validate it honestly", summary: "Learn to distrust a pretty equity curve.", lessons: [L.engine, L.biases, L.report, L.dd, L.tradeStats], milestones: [M.ran_sweep] },
      { id: "risk", title: "Manage risk", summary: "Survive the drawdowns that will come.", lessons: [L.sizing, L.ruin, L.publish], milestones: [M.published] },
    ],
  },
  builder: {
    id: "builder",
    title: "Strategy Builder Track",
    tagline: "You know the basics — now design, stress-test and share real systems.",
    stages: [
      { id: "refresh", title: "Sharpen the toolkit", summary: "Indicators and costs, quickly.", lessons: [L.costs, L.ma, L.vol, L.adx, L.volume], milestones: [M.first_backtest, M.used_assistant] },
      { id: "design", title: "Design playbook", summary: "Trend, mean reversion, breakouts and filters.", lessons: [L.anatomy, L.trend, L.meanrev, L.breakout, L.filters, L.exits], milestones: [M.saved_strategy] },
      { id: "validate", title: "Professional validation", summary: "Report literacy, Monte Carlo and overfitting.", lessons: [L.biases, L.report, L.tradeStats, L.mc, L.wf], milestones: [M.ran_sweep, M.ran_walkforward] },
      { id: "code", title: "Go further with code & AI", summary: "Express ideas the visual builder can't.", lessons: [L.firstCode, L.prompting], milestones: [M.used_code] },
      { id: "ship", title: "Risk & going live", summary: "Sizing, paper trading and publishing.", lessons: [L.sizing, L.ruin, L.paper, L.portfolio, L.publish], milestones: [M.published, M.forked] },
    ],
  },
  quant: {
    id: "quant",
    title: "Quant Developer Track",
    tagline: "Code-first: rigorous research workflow, robustness statistics and AI-assisted development.",
    stages: [
      { id: "engine", title: "Know your engine", summary: "Exactly how fills, stops and costs are simulated.", lessons: [L.engine, L.costs, L.biases], milestones: [M.first_backtest] },
      { id: "code", title: "Code strategies", summary: "The API, the ta library and order handling.", lessons: [L.firstCode, L.taLib, L.ordersCode, L.debugging], milestones: [M.used_code, M.saved_strategy] },
      { id: "ai", title: "AI-assisted research", summary: "Prompt well, verify everything.", lessons: [L.prompting, L.filters], milestones: [M.used_assistant] },
      { id: "stats", title: "Statistics of edge", summary: "Sharpe, PSR/DSR, Monte Carlo, walk-forward.", lessons: [L.report, L.tradeStats, L.mc, L.wf], milestones: [M.ran_sweep, M.ran_walkforward] },
      { id: "deploy", title: "Portfolio & deployment", summary: "Sizing, portfolio construction, paper trading.", lessons: [L.sizing, L.portfolio, L.paper, L.publish], milestones: [M.published, M.forked] },
    ],
  },
};

export function pickTrack(a: Answers): TrackId {
  if (a.coding === "fluent" || (a.experience === "experienced" && a.coding !== "none")) return "quant";
  if (a.experience === "new") return "foundations";
  return "builder";
}

export function weeksEstimate(track: Track, hours: Answers["hours"], minutesByLesson: Record<string, number>): number {
  const lessonMinutes = track.stages.flatMap((s) => s.lessons).reduce((sum, k) => sum + (minutesByLesson[k] ?? 10), 0);
  const handsOn = track.stages.reduce((sum, s) => sum + s.milestones.length * 45, 0);
  const perWeek = { "1-2": 90, "3-5": 240, "6+": 420 }[hours];
  return Math.max(1, Math.ceil((lessonMinutes * 1.5 + handsOn) / perWeek));
}
