function toNum(v) {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseCsv(text) {
  return text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split(','));
}

async function fetchCsv(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Stooq HTTP ${res.status}`);
  return res.text();
}

// Bieżące/ostatnie notowania kilku symboli naraz.
// Endpoint: https://stooq.pl/q/l/?s=pkn,pko&f=sd2t2ohlcv&h&e=csv
async function fetchQuotes(symbols) {
  // Symbole trzeba kodować osobno i łączyć nieprzekodowanym przecinkiem —
  // encodeURIComponent na całym ciągu zamienia przecinki na %2C, co Stooq
  // odbiera jako jeden nieznany symbol i odpowiada 404.
  const s = symbols.map(encodeURIComponent).join(',');
  const url = `https://stooq.pl/q/l/?s=${s}&f=sd2t2ohlcv&h&e=csv`;
  const text = await fetchCsv(url);
  const [, ...rows] = parseCsv(text);
  return rows.map((row) => {
    const [symbol, date, time, open, high, low, close, volume] = row;
    return {
      symbol: (symbol || '').toLowerCase(),
      date,
      time,
      open: toNum(open),
      high: toNum(high),
      low: toNum(low),
      close: toNum(close),
      volume: toNum(volume),
    };
  });
}

// Dzienne dane historyczne jednego symbolu.
// Endpoint: https://stooq.pl/q/d/l/?s=pkn&i=d
async function fetchHistory(symbol, days = 180) {
  const url = `https://stooq.pl/q/d/l/?s=${encodeURIComponent(symbol)}&i=d`;
  const text = await fetchCsv(url);
  const [, ...rows] = parseCsv(text);
  const parsed = rows
    .map((row) => {
      const [date, open, high, low, close, volume] = row;
      return { date, open: toNum(open), high: toNum(high), low: toNum(low), close: toNum(close), volume: toNum(volume) };
    })
    .filter((r) => r.date && r.close != null);
  return parsed.slice(-days);
}

module.exports = { fetchQuotes, fetchHistory, parseCsv, toNum };
