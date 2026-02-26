// Simple in-memory cache for stock prices
interface PriceCache {
  [ticker: string]: { price: number; timestamp: number };
}

const cache: PriceCache = {};
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

export async function getStockPrices(tickers: string[]): Promise<Record<string, number>> {
  const results: Record<string, number> = {};
  const tickersToFetch: string[] = [];

  // Check cache first
  for (const ticker of tickers) {
    const cached = cache[ticker];
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      results[ticker] = cached.price;
    } else {
      tickersToFetch.push(ticker);
    }
  }

  if (tickersToFetch.length === 0) return results;

  // Try to fetch live prices using yahoo-finance2
  try {
    // Dynamic import with ts-ignore for ESM module compatibility
    // @ts-ignore - yahoo-finance2 uses ESM exports
    const yahooFinance = await (Function('return import("yahoo-finance2")')() as Promise<any>);
    const yf = yahooFinance.default || yahooFinance;

    for (const ticker of tickersToFetch) {
      try {
        const quote = await yf.quote(ticker);
        if (quote && quote.regularMarketPrice) {
          const price = quote.regularMarketPrice;
          cache[ticker] = { price, timestamp: Date.now() };
          results[ticker] = price;
        }
      } catch {
        // If individual ticker fails, use a fallback
        console.warn(`Failed to fetch price for ${ticker}`);
        results[ticker] = getFallbackPrice(ticker);
      }
    }
  } catch {
    // If yahoo-finance2 isn't available, use fallback prices
    console.warn('yahoo-finance2 not available, using fallback prices');
    for (const ticker of tickersToFetch) {
      results[ticker] = getFallbackPrice(ticker);
      cache[ticker] = { price: results[ticker], timestamp: Date.now() };
    }
  }

  return results;
}

// Fallback prices for when API is unavailable (seeded realistic values)
function getFallbackPrice(ticker: string): number {
  const fallbacks: Record<string, number> = {
    AAPL: 178.50,
    MSFT: 415.20,
    NVDA: 720.00,
    VOO: 480.50,
    LUMI: 34.80,
  };
  return fallbacks[ticker] || 100;
}
