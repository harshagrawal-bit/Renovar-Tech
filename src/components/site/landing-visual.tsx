// Illustrative hero composition (static, deterministic) — not a real backtest.

function walk(seed: number, n: number, drift: number, vol: number) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [100];
  for (let i = 1; i < n; i++) out.push(out[i - 1] * (1 + drift + (rnd() - 0.5) * vol));
  return out;
}

function path(v: number[], w: number, h: number, lo: number, hi: number) {
  return v.map((x, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * w).toFixed(1)},${(h - ((x - lo) / (hi - lo)) * h).toFixed(1)}`).join("");
}

export function HeroVisual() {
  const strat = walk(7, 160, 0.0042, 0.028);
  const bench = walk(19, 160, 0.0026, 0.045);
  const lo = Math.min(...strat, ...bench) * 0.97;
  const hi = Math.max(...strat, ...bench) * 1.02;
  const W = 560;
  const H = 210;
  const sp = path(strat, W, H, lo, hi);
  const dd: number[] = [];
  for (let i = 0, peak = strat[0]; i < strat.length; i++) {
    peak = Math.max(peak, strat[i]);
    dd.push((strat[i] / peak - 1) * 100);
  }
  const ddMin = Math.min(...dd);
  const ddPath = dd.map((x, i) => `${i ? "L" : "M"}${((i / (dd.length - 1)) * W).toFixed(1)},${((x / ddMin) * 46).toFixed(1)}`).join("");

  return (
    <div className="relative">
      <div className="absolute -inset-8 rounded-[32px] bg-[radial-gradient(60%_60%_at_50%_40%,rgb(139_124_255/0.28),transparent_70%)] blur-2xl" />
      <div className="glass relative rounded-3xl p-5 shadow-[0_40px_120px_-40px_rgb(0_0_0/0.8)]">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-gradient-to-br from-[#5fe3cf] to-[#3ee6c4] text-lg font-bold text-[#04130d]">A</span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-ink">EMA trend + ATR stop · QQQ 1D</div>
            <div className="text-[11.5px] text-ink-3">Score 84/100 · lookahead check passed · 2.1k bars</div>
          </div>
          <span className="rounded-full border border-line px-2 py-0.5 text-[10.5px] text-ink-3">Illustrative</span>
        </div>
        <div className="num mt-4 grid grid-cols-4 gap-2">
          {[
            ["CAGR", "+14.2%", "text-good"],
            ["Sharpe", "1.12", "text-ink"],
            ["Max DD", "−17.8%", "text-bad"],
            ["Win rate", "41%", "text-ink"],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-xl border border-line bg-bg/40 px-3 py-2">
              <div className="text-[9.5px] uppercase tracking-[0.1em] text-ink-3">{l}</div>
              <div className={`text-[15px] font-semibold ${c}`}>{v}</div>
            </div>
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H + 60}`} className="mt-4 w-full" aria-hidden>
          <defs>
            <linearGradient id="hero-eq" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3987e5" stopOpacity="0.35" />
              <stop offset="1" stopColor="#3987e5" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" />
          ))}
          <path d={path(bench, W, H, lo, hi)} fill="none" stroke="#8a90a0" strokeWidth="1.6" strokeDasharray="5 4" />
          <path d={`${sp}L${W},${H}L0,${H}Z`} fill="url(#hero-eq)" />
          <path d={sp} fill="none" stroke="#3987e5" strokeWidth="2.2" />
          <g transform={`translate(0 ${H + 10})`}>
            <path d={`${ddPath}L${W},0L0,0Z`} fill="rgba(240,97,109,0.22)" />
            <path d={ddPath} fill="none" stroke="#f0616d" strokeWidth="1.2" />
          </g>
        </svg>
        <div className="mt-1 flex items-center gap-4 text-[11px] text-ink-3">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-[#3987e5]" /> Strategy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-3.5 border-t-2 border-dashed border-[#8a90a0]" /> Buy & hold
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded-sm bg-[#f0616d]/40" /> Drawdown
          </span>
        </div>
      </div>
      <div className="glass absolute -bottom-8 -left-6 hidden w-[250px] rounded-2xl p-3.5 shadow-2xl md:block">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">Monte Carlo · 1,000 runs</div>
        <div className="num mt-1.5 flex items-baseline justify-between text-[12px]">
          <span className="text-ink-3">95th pct drawdown</span>
          <span className="font-semibold text-bad">−26.4%</span>
        </div>
        <div className="num mt-1 flex items-baseline justify-between text-[12px]">
          <span className="text-ink-3">Beats random entries</span>
          <span className="font-semibold text-good">96%</span>
        </div>
      </div>
      <div className="glass absolute -right-5 -top-6 hidden rounded-2xl px-3.5 py-2.5 shadow-2xl md:block">
        <div className="font-mono text-[11px] text-ink-2">
          <span className="text-[#b9a8ff]">Buy when</span> EMA(20) <span className="text-ink-3">crosses above</span> EMA(50)
        </div>
      </div>
    </div>
  );
}
