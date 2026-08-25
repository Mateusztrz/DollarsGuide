function toWarsawSymbol(symbol) {
  return `${symbol.toUpperCase()}.WA`;
}

// Yahoo Finance chart API. Unofficial/undocumented but widely used and, unlike
// Stooq's "last quote" endpoint, not geo-restricted — useful for live-ish
// intraday prices. Could change or break without notice; there is no formal
// contract for this endpoint.
async function fetchQuote(symbol) {
  const yahooSymbol = toWarsawSymbol(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=5m&range=1d`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Yahoo HTTP ${res.status}`);
  const data = await res.json();

  const error = data && data.chart && data.chart.error;
  if (error) throw new Error(`Yahoo error: ${error.description || error.code}`);

  const result = data && data.chart && data.chart.result && data.chart.result[0];
  const meta = result && result.meta;
  if (!meta) throw new Error(`Brak danych dla ${yahooSymbol}`);

  const price = typeof meta.regularMarketPrice === 'number' ? meta.regularMarketPrice : null;
  const previousClose =
    typeof meta.chartPreviousClose === 'number'
      ? meta.chartPreviousClose
      : typeof meta.previousClose === 'number'
        ? meta.previousClose
        : null;

  return {
    symbol: symbol.toLowerCase(),
    price,
    previousClose,
    changePct: price != null && previousClose ? ((price - previousClose) / previousClose) * 100 : null,
    volume: typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : null,
    dayHigh: typeof meta.regularMarketDayHigh === 'number' ? meta.regularMarketDayHigh : null,
    dayLow: typeof meta.regularMarketDayLow === 'number' ? meta.regularMarketDayLow : null,
    marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
  };
}

async function fetchQuotes(symbols) {
  const results = await Promise.allSettled(symbols.map((s) => fetchQuote(s)));
  return results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
}

module.exports = { fetchQuote, fetchQuotes };
