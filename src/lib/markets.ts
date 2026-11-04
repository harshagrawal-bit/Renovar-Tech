import type { Interval, MarketRef, Source } from "@/engine/types";

export interface MarketPreset extends MarketRef {
  name: string;
  group: "US" | "India" | "Crypto" | "Forex" | "Commodities" | "Indices";
}

const d = (symbol: string, name: string, group: MarketPreset["group"], source: Source = "yahoo"): MarketPreset => ({
  symbol,
  name,
  group,
  source,
  interval: "1d",
});

export const PRESETS: MarketPreset[] = [
  d("SPY", "S&P 500 ETF", "US"),
  d("QQQ", "Nasdaq 100 ETF", "US"),
  d("AAPL", "Apple", "US"),
  d("NVDA", "NVIDIA", "US"),
  d("MSFT", "Microsoft", "US"),
  d("TSLA", "Tesla", "US"),
  d("^NSEI", "NIFTY 50", "India"),
  d("^NSEBANK", "NIFTY Bank", "India"),
  d("RELIANCE.NS", "Reliance Industries", "India"),
  d("TCS.NS", "Tata Consultancy", "India"),
  d("HDFCBANK.NS", "HDFC Bank", "India"),
  d("INFY.NS", "Infosys", "India"),
  d("BTCUSDT", "Bitcoin / USDT", "Crypto", "binance"),
  d("ETHUSDT", "Ether / USDT", "Crypto", "binance"),
  d("SOLUSDT", "Solana / USDT", "Crypto", "binance"),
  d("BNBUSDT", "BNB / USDT", "Crypto", "binance"),
  d("EURUSD=X", "EUR / USD", "Forex"),
  d("GBPUSD=X", "GBP / USD", "Forex"),
  d("USDJPY=X", "USD / JPY", "Forex"),
  d("USDINR=X", "USD / INR", "Forex"),
  d("GC=F", "Gold futures", "Commodities"),
  d("CL=F", "Crude oil futures", "Commodities"),
  d("SI=F", "Silver futures", "Commodities"),
  d("^GSPC", "S&P 500 index", "Indices"),
  d("^IXIC", "Nasdaq Composite", "Indices"),
  d("^DJI", "Dow Jones", "Indices"),
];

export const INTERVALS: { value: Interval; label: string; sources: Source[]; note: string }[] = [
  { value: "5m", label: "5m", sources: ["yahoo", "binance"], note: "Yahoo: last 60 days" },
  { value: "15m", label: "15m", sources: ["yahoo", "binance"], note: "Yahoo: last 60 days" },
  { value: "1h", label: "1H", sources: ["yahoo", "binance"], note: "Yahoo: last 2 years" },
  { value: "4h", label: "4H", sources: ["binance"], note: "Binance only" },
  { value: "1d", label: "1D", sources: ["yahoo", "binance"], note: "Full history" },
  { value: "1w", label: "1W", sources: ["yahoo", "binance"], note: "Full history" },
];

export const presetName = (m: MarketRef) => PRESETS.find((p) => p.symbol === m.symbol && p.source === m.source)?.name;
