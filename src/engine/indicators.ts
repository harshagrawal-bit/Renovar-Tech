// Technical indicator library. Every function is causal (output[i] only uses inputs[0..i])
// and returns a Float64Array the same length as the input, NaN during warm-up.
// Conventions match TradingView / TA-Lib: EMA seeded with an SMA, Wilder RMA for RSI/ATR/ADX,
// population standard deviation for Bollinger Bands.

export type Series = ArrayLike<number>;

export interface HLC {
  high: Series;
  low: Series;
  close: Series;
}

export interface OHLCV extends HLC {
  open: Series;
  volume: Series;
}

const isNum = (x: number) => !Number.isNaN(x);

function nans(n: number): Float64Array {
  return new Float64Array(n).fill(NaN);
}

function period(n: number): number {
  const p = Math.floor(n);
  return p >= 1 ? p : 1;
}

export function sma(src: Series, n: number): Float64Array {
  n = period(n);
  const len = src.length;
  const out = nans(len);
  let sum = 0;
  let bad = 0;
  for (let i = 0; i < len; i++) {
    const x = src[i];
    if (isNum(x)) sum += x;
    else bad++;
    if (i >= n) {
      const y = src[i - n];
      if (isNum(y)) sum -= y;
      else bad--;
    }
    if (i >= n - 1 && bad === 0) out[i] = sum / n;
  }
  return out;
}

/** Exponential smoothing seeded with the SMA of the first `n` consecutive valid values. */
function smooth(src: Series, n: number, alpha: number): Float64Array {
  const len = src.length;
  const out = nans(len);
  let run = 0;
  let sum = 0;
  let prev = NaN;
  for (let i = 0; i < len; i++) {
    const x = src[i];
    if (Number.isNaN(prev)) {
      if (!isNum(x)) {
        run = 0;
        sum = 0;
        continue;
      }
      run++;
      sum += x;
      if (run === n) {
        prev = sum / n;
        out[i] = prev;
      }
      continue;
    }
    if (!isNum(x)) continue;
    prev = alpha * x + (1 - alpha) * prev;
    out[i] = prev;
  }
  return out;
}

export function ema(src: Series, n: number): Float64Array {
  n = period(n);
  return smooth(src, n, 2 / (n + 1));
}

/** Wilder's moving average (RMA), alpha = 1/n. */
export function rma(src: Series, n: number): Float64Array {
  n = period(n);
  return smooth(src, n, 1 / n);
}

export function wma(src: Series, n: number): Float64Array {
  n = period(n);
  const len = src.length;
  const out = nans(len);
  const denom = (n * (n + 1)) / 2;
  for (let i = n - 1; i < len; i++) {
    let acc = 0;
    let ok = true;
    for (let k = 0; k < n; k++) {
      const x = src[i - k];
      if (!isNum(x)) {
        ok = false;
        break;
      }
      acc += x * (n - k);
    }
    if (ok) out[i] = acc / denom;
  }
  return out;
}

export function hma(src: Series, n: number): Float64Array {
  n = period(n);
  const half = wma(src, Math.max(1, Math.floor(n / 2)));
  const full = wma(src, n);
  const diff = new Float64Array(src.length);
  for (let i = 0; i < src.length; i++) diff[i] = 2 * half[i] - full[i];
  return wma(diff, Math.max(1, Math.floor(Math.sqrt(n))));
}

/** Population standard deviation over a rolling window. */
export function stdev(src: Series, n: number): Float64Array {
  n = period(n);
  const len = src.length;
  const out = nans(len);
  const mean = sma(src, n);
  for (let i = n - 1; i < len; i++) {
    const m = mean[i];
    if (!isNum(m)) continue;
    let acc = 0;
    for (let k = 0; k < n; k++) {
      const d = src[i - k] - m;
      acc += d * d;
    }
    out[i] = Math.sqrt(acc / n);
  }
  return out;
}

export function zscore(src: Series, n: number): Float64Array {
  const m = sma(src, n);
  const s = stdev(src, n);
  const out = nans(src.length);
  for (let i = 0; i < src.length; i++) {
    if (s[i] > 0) out[i] = (src[i] - m[i]) / s[i];
  }
  return out;
}

export function highest(src: Series, n: number): Float64Array {
  n = period(n);
  const len = src.length;
  const out = nans(len);
  for (let i = n - 1; i < len; i++) {
    let m = -Infinity;
    for (let k = 0; k < n; k++) {
      const x = src[i - k];
      if (!isNum(x)) {
        m = NaN;
        break;
      }
      if (x > m) m = x;
    }
    out[i] = m;
  }
  return out;
}

export function lowest(src: Series, n: number): Float64Array {
  n = period(n);
  const len = src.length;
  const out = nans(len);
  for (let i = n - 1; i < len; i++) {
    let m = Infinity;
    for (let k = 0; k < n; k++) {
      const x = src[i - k];
      if (!isNum(x)) {
        m = NaN;
        break;
      }
      if (x < m) m = x;
    }
    out[i] = m;
  }
  return out;
}

export function change(src: Series, n = 1): Float64Array {
  n = period(n);
  const out = nans(src.length);
  for (let i = n; i < src.length; i++) out[i] = src[i] - src[i - n];
  return out;
}

export function mom(src: Series, n = 10): Float64Array {
  return change(src, n);
}

/** Rate of change in percent. */
export function roc(src: Series, n = 10): Float64Array {
  n = period(n);
  const out = nans(src.length);
  for (let i = n; i < src.length; i++) {
    const base = src[i - n];
    if (base !== 0) out[i] = (100 * (src[i] - base)) / base;
  }
  return out;
}

export function rsi(src: Series, n = 14): Float64Array {
  n = period(n);
  const len = src.length;
  const gains = nans(len);
  const losses = nans(len);
  for (let i = 1; i < len; i++) {
    const d = src[i] - src[i - 1];
    if (!isNum(d)) continue;
    gains[i] = d > 0 ? d : 0;
    losses[i] = d < 0 ? -d : 0;
  }
  const ag = rma(gains, n);
  const al = rma(losses, n);
  const out = nans(len);
  for (let i = 0; i < len; i++) {
    const g = ag[i];
    const l = al[i];
    if (!isNum(g) || !isNum(l)) continue;
    if (l === 0) out[i] = g === 0 ? 50 : 100;
    else out[i] = 100 - 100 / (1 + g / l);
  }
  return out;
}

export function macd(src: Series, fast = 12, slow = 26, signal = 9) {
  const f = ema(src, fast);
  const s = ema(src, slow);
  const line = nans(src.length);
  for (let i = 0; i < src.length; i++) line[i] = f[i] - s[i];
  const sig = ema(line, signal);
  const hist = nans(src.length);
  for (let i = 0; i < src.length; i++) hist[i] = line[i] - sig[i];
  return { macd: line, signal: sig, hist };
}

export function bbands(src: Series, n = 20, mult = 2) {
  const middle = sma(src, n);
  const sd = stdev(src, n);
  const len = src.length;
  const upper = nans(len);
  const lower = nans(len);
  const percentB = nans(len);
  const bandwidth = nans(len);
  for (let i = 0; i < len; i++) {
    if (!isNum(middle[i])) continue;
    upper[i] = middle[i] + mult * sd[i];
    lower[i] = middle[i] - mult * sd[i];
    const w = upper[i] - lower[i];
    if (w > 0) percentB[i] = (src[i] - lower[i]) / w;
    if (middle[i] !== 0) bandwidth[i] = w / middle[i];
  }
  return { upper, middle, lower, percentB, bandwidth };
}

/** True range; the first bar has no previous close so TR = high − low. */
export function tr(d: HLC): Float64Array {
  const len = d.close.length;
  const out = nans(len);
  for (let i = 0; i < len; i++) {
    const hl = d.high[i] - d.low[i];
    if (i === 0) {
      out[i] = hl;
      continue;
    }
    const pc = d.close[i - 1];
    out[i] = Math.max(hl, Math.abs(d.high[i] - pc), Math.abs(d.low[i] - pc));
  }
  return out;
}

export function atr(d: HLC, n = 14): Float64Array {
  return rma(tr(d), n);
}

export function stoch(d: HLC, kPeriod = 14, kSmooth = 3, dPeriod = 3) {
  const hh = highest(d.high, kPeriod);
  const ll = lowest(d.low, kPeriod);
  const raw = nans(d.close.length);
  for (let i = 0; i < raw.length; i++) {
    if (!isNum(hh[i])) continue;
    const range = hh[i] - ll[i];
    raw[i] = range > 0 ? (100 * (d.close[i] - ll[i])) / range : 50;
  }
  const k = sma(raw, kSmooth);
  return { k, d: sma(k, dPeriod) };
}

export function adx(d: HLC, n = 14) {
  const len = d.close.length;
  const plusDM = nans(len);
  const minusDM = nans(len);
  const trs = nans(len);
  for (let i = 1; i < len; i++) {
    const up = d.high[i] - d.high[i - 1];
    const down = d.low[i - 1] - d.low[i];
    plusDM[i] = up > down && up > 0 ? up : 0;
    minusDM[i] = down > up && down > 0 ? down : 0;
    const pc = d.close[i - 1];
    trs[i] = Math.max(d.high[i] - d.low[i], Math.abs(d.high[i] - pc), Math.abs(d.low[i] - pc));
  }
  const sTR = rma(trs, n);
  const sP = rma(plusDM, n);
  const sM = rma(minusDM, n);
  const plusDI = nans(len);
  const minusDI = nans(len);
  const dx = nans(len);
  for (let i = 0; i < len; i++) {
    if (!(sTR[i] > 0)) continue;
    plusDI[i] = (100 * sP[i]) / sTR[i];
    minusDI[i] = (100 * sM[i]) / sTR[i];
    const s = plusDI[i] + minusDI[i];
    dx[i] = s > 0 ? (100 * Math.abs(plusDI[i] - minusDI[i])) / s : 0;
  }
  return { adx: rma(dx, n), plusDI, minusDI };
}

export function cci(d: HLC, n = 20): Float64Array {
  n = period(n);
  const len = d.close.length;
  const tp = new Float64Array(len);
  for (let i = 0; i < len; i++) tp[i] = (d.high[i] + d.low[i] + d.close[i]) / 3;
  const m = sma(tp, n);
  const out = nans(len);
  for (let i = n - 1; i < len; i++) {
    if (!isNum(m[i])) continue;
    let dev = 0;
    for (let k = 0; k < n; k++) dev += Math.abs(tp[i - k] - m[i]);
    dev /= n;
    out[i] = dev > 0 ? (tp[i] - m[i]) / (0.015 * dev) : 0;
  }
  return out;
}

export function willr(d: HLC, n = 14): Float64Array {
  const hh = highest(d.high, n);
  const ll = lowest(d.low, n);
  const out = nans(d.close.length);
  for (let i = 0; i < out.length; i++) {
    if (!isNum(hh[i])) continue;
    const range = hh[i] - ll[i];
    out[i] = range > 0 ? (-100 * (hh[i] - d.close[i])) / range : -50;
  }
  return out;
}

export function mfi(d: HLC & { volume: Series }, n = 14): Float64Array {
  n = period(n);
  const len = d.close.length;
  const tp = new Float64Array(len);
  for (let i = 0; i < len; i++) tp[i] = (d.high[i] + d.low[i] + d.close[i]) / 3;
  const out = nans(len);
  for (let i = n; i < len; i++) {
    let pos = 0;
    let neg = 0;
    for (let k = 0; k < n; k++) {
      const j = i - k;
      const flow = tp[j] * d.volume[j];
      if (tp[j] > tp[j - 1]) pos += flow;
      else if (tp[j] < tp[j - 1]) neg += flow;
    }
    // No volume (e.g. spot forex) → money flow is undefined, not neutral.
    if (pos + neg === 0) continue;
    out[i] = neg === 0 ? 100 : 100 - 100 / (1 + pos / neg);
  }
  return out;
}

export function obv(d: { close: Series; volume: Series }): Float64Array {
  const len = d.close.length;
  const out = new Float64Array(len);
  for (let i = 1; i < len; i++) {
    const dc = d.close[i] - d.close[i - 1];
    out[i] = out[i - 1] + (dc > 0 ? d.volume[i] : dc < 0 ? -d.volume[i] : 0);
  }
  return out;
}

/** Rolling volume-weighted average of the typical price over `n` bars. NaN when the window has no volume. */
export function vwap(d: HLC & { volume: Series }, n = 20): Float64Array {
  n = period(n);
  const len = d.close.length;
  const out = nans(len);
  for (let i = n - 1; i < len; i++) {
    let pv = 0;
    let vol = 0;
    for (let k = 0; k < n; k++) {
      const j = i - k;
      const v = d.volume[j] || 0;
      pv += ((d.high[j] + d.low[j] + d.close[j]) / 3) * v;
      vol += v;
    }
    if (vol > 0) out[i] = pv / vol;
  }
  return out;
}

export function donchian(d: { high: Series; low: Series }, n = 20) {
  const upper = highest(d.high, n);
  const lower = lowest(d.low, n);
  const middle = nans(upper.length);
  for (let i = 0; i < middle.length; i++) middle[i] = (upper[i] + lower[i]) / 2;
  return { upper, middle, lower };
}

export function keltner(d: HLC, n = 20, mult = 2, atrPeriod = 10) {
  const middle = ema(d.close, n);
  const a = atr(d, atrPeriod);
  const len = middle.length;
  const upper = nans(len);
  const lower = nans(len);
  for (let i = 0; i < len; i++) {
    upper[i] = middle[i] + mult * a[i];
    lower[i] = middle[i] - mult * a[i];
  }
  return { upper, middle, lower };
}

/** Supertrend. `direction` is 1 in an uptrend (line below price) and -1 in a downtrend. */
export function supertrend(d: HLC, n = 10, mult = 3) {
  const len = d.close.length;
  const a = atr(d, n);
  const value = nans(len);
  const direction = nans(len);
  let fu = NaN;
  let fl = NaN;
  let dir = -1;
  let started = false;
  for (let i = 0; i < len; i++) {
    if (!isNum(a[i])) continue;
    const mid = (d.high[i] + d.low[i]) / 2;
    const bu = mid + mult * a[i];
    const bl = mid - mult * a[i];
    if (!started) {
      fu = bu;
      fl = bl;
      dir = d.close[i] > bu ? 1 : -1;
      started = true;
    } else {
      const pc = d.close[i - 1];
      const nextU = bu < fu || pc > fu ? bu : fu;
      const nextL = bl > fl || pc < fl ? bl : fl;
      if (dir === -1) dir = d.close[i] > nextU ? 1 : -1;
      else dir = d.close[i] < nextL ? -1 : 1;
      fu = nextU;
      fl = nextL;
    }
    direction[i] = dir;
    value[i] = dir === 1 ? fl : fu;
  }
  return { value, direction };
}

/** Wilder's Parabolic SAR. value[i] is the stop level in force after bar i closes. */
export function psar(d: { high: Series; low: Series; close: Series }, step = 0.02, max = 0.2): Float64Array {
  const len = d.close.length;
  const out = nans(len);
  if (len < 2) return out;
  let up = d.close[1] >= d.close[0];
  let sar = up ? d.low[0] : d.high[0];
  let ep = up ? d.high[1] : d.low[1];
  let af = step;
  out[1] = sar;
  for (let i = 2; i < len; i++) {
    let next = sar + af * (ep - sar);
    if (up) {
      next = Math.min(next, d.low[i - 1], d.low[i - 2]);
      if (d.low[i] < next) {
        up = false;
        next = ep;
        ep = d.low[i];
        af = step;
      } else if (d.high[i] > ep) {
        ep = d.high[i];
        af = Math.min(af + step, max);
      }
    } else {
      next = Math.max(next, d.high[i - 1], d.high[i - 2]);
      if (d.high[i] > next) {
        up = true;
        next = ep;
        ep = d.high[i];
        af = step;
      } else if (d.low[i] < ep) {
        ep = d.low[i];
        af = Math.min(af + step, max);
      }
    }
    sar = next;
    out[i] = sar;
  }
  return out;
}

export const ta = {
  sma,
  ema,
  wma,
  hma,
  rma,
  rsi,
  roc,
  mom,
  change,
  stdev,
  zscore,
  highest,
  lowest,
  macd,
  bbands,
  tr,
  atr,
  stoch,
  adx,
  cci,
  willr,
  mfi,
  obv,
  vwap,
  donchian,
  keltner,
  supertrend,
  psar,
};

export type TA = typeof ta;
