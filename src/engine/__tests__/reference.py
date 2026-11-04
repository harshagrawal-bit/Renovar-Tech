"""Independent, deliberately naive indicator implementations used to cross-check indicators.ts.
Run: python3 src/engine/__tests__/reference.py > src/engine/__tests__/reference.json
"""
import json, math, random

random.seed(42)
N = 400
o, h, l, c, v = [], [], [], [], []
price = 100.0
for i in range(N):
    op = price
    cl = op * (1 + random.gauss(0.0004, 0.015))
    hi = max(op, cl) * (1 + abs(random.gauss(0, 0.006)))
    lo = min(op, cl) * (1 - abs(random.gauss(0, 0.006)))
    o.append(op); h.append(hi); l.append(lo); c.append(cl); v.append(float(random.randint(1000, 5000)))
    price = cl * (1 + random.gauss(0, 0.002))

NAN = None

def sma(x, n):
    return [NAN if i < n - 1 else sum(x[i - n + 1:i + 1]) / n for i in range(len(x))]

def first_valid(x):
    for i, a in enumerate(x):
        if a is not None:
            return i
    return len(x)

def ema_like(x, n, alpha):
    out = [NAN] * len(x)
    s = first_valid(x)
    if s + n - 1 >= len(x):
        return out
    prev = sum(x[s:s + n]) / n
    out[s + n - 1] = prev
    for i in range(s + n, len(x)):
        prev = alpha * x[i] + (1 - alpha) * prev
        out[i] = prev
    return out

def ema(x, n): return ema_like(x, n, 2 / (n + 1))
def rma(x, n): return ema_like(x, n, 1 / n)

def rsi(x, n):
    gains = [NAN] + [max(x[i] - x[i - 1], 0) for i in range(1, len(x))]
    losses = [NAN] + [max(x[i - 1] - x[i], 0) for i in range(1, len(x))]
    ag, al = rma(gains, n), rma(losses, n)
    out = []
    for g, lo_ in zip(ag, al):
        if g is None: out.append(NAN)
        elif lo_ == 0: out.append(100.0 if g > 0 else 50.0)
        else: out.append(100 - 100 / (1 + g / lo_))
    return out

def tr():
    return [h[0] - l[0]] + [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])) for i in range(1, N)]

def atr(n): return rma(tr(), n)

def macd(x, f, s, sig):
    ef, es = ema(x, f), ema(x, s)
    line = [NAN if a is None or b is None else a - b for a, b in zip(ef, es)]
    sg = ema(line, sig)
    hist = [NAN if a is None or b is None else a - b for a, b in zip(line, sg)]
    return line, sg, hist

def bb(x, n, k):
    mid = sma(x, n)
    up, lo_ = [], []
    for i in range(len(x)):
        if mid[i] is None: up.append(NAN); lo_.append(NAN); continue
        w = x[i - n + 1:i + 1]
        sd = math.sqrt(sum((a - mid[i]) ** 2 for a in w) / n)
        up.append(mid[i] + k * sd); lo_.append(mid[i] - k * sd)
    return up, mid, lo_

def stoch(kp, ks, dp):
    raw = []
    for i in range(N):
        if i < kp - 1: raw.append(NAN); continue
        hh, ll = max(h[i - kp + 1:i + 1]), min(l[i - kp + 1:i + 1])
        raw.append(100 * (c[i] - ll) / (hh - ll) if hh > ll else 50.0)
    def sma_nan(x, n):
        out = []
        for i in range(len(x)):
            w = x[max(0, i - n + 1):i + 1]
            out.append(NAN if i < n - 1 or any(a is None for a in w) else sum(w) / n)
        return out
    k = sma_nan(raw, ks)
    return k, sma_nan(k, dp)

def adx(n):
    pdm, mdm, trs = [NAN], [NAN], [NAN]
    for i in range(1, N):
        up, dn = h[i] - h[i - 1], l[i - 1] - l[i]
        pdm.append(up if up > dn and up > 0 else 0.0)
        mdm.append(dn if dn > up and dn > 0 else 0.0)
        trs.append(max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])))
    st, sp, sm = rma(trs, n), rma(pdm, n), rma(mdm, n)
    pdi, mdi, dx = [], [], []
    for a, b, t in zip(sp, sm, st):
        if t is None or t <= 0: pdi.append(NAN); mdi.append(NAN); dx.append(NAN); continue
        p_, m_ = 100 * a / t, 100 * b / t
        pdi.append(p_); mdi.append(m_)
        dx.append(100 * abs(p_ - m_) / (p_ + m_) if p_ + m_ > 0 else 0.0)
    return rma(dx, n), pdi, mdi

def cci(n):
    tp = [(h[i] + l[i] + c[i]) / 3 for i in range(N)]
    m = sma(tp, n)
    out = []
    for i in range(N):
        if m[i] is None: out.append(NAN); continue
        md = sum(abs(a - m[i]) for a in tp[i - n + 1:i + 1]) / n
        out.append((tp[i] - m[i]) / (0.015 * md) if md > 0 else 0.0)
    return out

m_line, m_sig, m_hist = macd(c, 12, 26, 9)
bu, bm, bl = bb(c, 20, 2)
sk, sd = stoch(14, 3, 3)
ax, pdi, mdi = adx(14)
print(json.dumps({
    "bars": {"t": [1700000000 + 86400 * i for i in range(N)], "o": o, "h": h, "l": l, "c": c, "v": v},
    "sma20": sma(c, 20), "ema20": ema(c, 20), "rsi14": rsi(c, 14), "atr14": atr(14),
    "macd": m_line, "macdSignal": m_sig, "macdHist": m_hist,
    "bbUpper": bu, "bbMiddle": bm, "bbLower": bl,
    "stochK": sk, "stochD": sd, "adx": ax, "plusDI": pdi, "minusDI": mdi, "cci20": cci(20),
}))
