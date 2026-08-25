const express = require('express');
const path = require('path');
const stooq = require('./stooq');
const tickers = require('./tickers');
const { TtlCache } = require('./cache');
const { analyzeHistory, buildSuggestions } = require('./suggestions');

const app = express();
const PORT = process.env.PORT || 3000;
const cache = new TtlCache();

const QUOTES_TTL = 5 * 60 * 1000;
const HISTORY_TTL = 60 * 60 * 1000;

const DISCLAIMER =
  'To nie jest porada inwestycyjna ani rekomendacja w rozumieniu przepisów prawa. ' +
  'Wyniki to automatyczne wskazania na podstawie prostych reguł analizy technicznej i mogą być błędne. ' +
  'Inwestowanie wiąże się z ryzykiem utraty części lub całości kapitału.';

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/tickers', (req, res) => {
  res.json(tickers);
});

app.get('/api/quotes', async (req, res) => {
  try {
    const cached = cache.get('quotes');
    if (cached) return res.json(cached);

    const byName = new Map(tickers.map((t) => [t.symbol, t.name]));
    const quotes = await stooq.fetchQuotes(tickers.map((t) => t.symbol));
    const result = quotes.map((q) => ({ ...q, name: byName.get(q.symbol) || q.symbol.toUpperCase() }));

    cache.set('quotes', result, QUOTES_TTL);
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: 'Nie udało się pobrać notowań ze Stooq.', detail: err.message });
  }
});

app.get('/api/history/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toLowerCase();
  try {
    const cacheKey = `history:${symbol}`;
    let history = cache.get(cacheKey);
    if (!history) {
      history = await stooq.fetchHistory(symbol, 180);
      cache.set(cacheKey, history, HISTORY_TTL);
    }
    res.json({ symbol, history, analysis: analyzeHistory(history) });
  } catch (err) {
    res.status(502).json({ error: `Nie udało się pobrać historii dla ${symbol}.`, detail: err.message });
  }
});

app.get('/api/suggestions', async (req, res) => {
  try {
    const cacheKey = 'suggestions';
    const cached = cache.get(cacheKey);
    if (cached) return res.json(cached);

    const withHistory = await Promise.allSettled(
      tickers.map(async (t) => {
        const cacheKeyH = `history:${t.symbol}`;
        let history = cache.get(cacheKeyH);
        if (!history) {
          history = await stooq.fetchHistory(t.symbol, 180);
          cache.set(cacheKeyH, history, HISTORY_TTL);
        }
        return { symbol: t.symbol, name: t.name, history };
      })
    );

    const usable = withHistory
      .filter((r) => r.status === 'fulfilled' && r.value.history.length > 20)
      .map((r) => r.value);

    const payload = {
      generatedAt: new Date().toISOString(),
      disclaimer: DISCLAIMER,
      suggestions: buildSuggestions(usable),
    };

    cache.set(cacheKey, payload, QUOTES_TTL);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: 'Nie udało się wygenerować sugestii.', detail: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`DollarsGuide server running on http://localhost:${PORT}`);
});
