const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchQuote, fetchQuotes } = require('../server/yahoo');

function stubFetch(t, jsonBySymbol) {
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    const match = /chart\/([A-Z0-9]+\.WA)/.exec(url);
    const symbol = match && match[1];
    const body = jsonBySymbol[symbol];
    if (!body) return { ok: false, status: 404 };
    return { ok: true, json: async () => body };
  };
  t.after(() => {
    global.fetch = originalFetch;
  });
}

function chartResponse(meta) {
  return { chart: { result: [{ meta, indicators: { quote: [{}] } }], error: null } };
}

test('fetchQuote reads price/volume/change from meta', async (t) => {
  stubFetch(t, {
    'PKN.WA': chartResponse({
      regularMarketPrice: 152.56,
      chartPreviousClose: 154,
      regularMarketVolume: 424329,
      regularMarketDayHigh: 153.82,
      regularMarketDayLow: 151.8,
      regularMarketTime: 1787659982,
    }),
  });

  const quote = await fetchQuote('pkn');
  assert.equal(quote.symbol, 'pkn');
  assert.equal(quote.price, 152.56);
  assert.equal(quote.previousClose, 154);
  assert.equal(quote.volume, 424329);
  assert.ok(Math.abs(quote.changePct - -0.9350649350649351) < 1e-9);
});

test('fetchQuote throws on a Yahoo chart error payload', async (t) => {
  stubFetch(t, {});
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ chart: { result: null, error: { code: 'Not Found', description: 'No data found' } } }),
  });
  t.after(() => {});

  await assert.rejects(() => fetchQuote('xyz'), /Yahoo error/);
});

test('fetchQuotes drops symbols that fail and keeps the rest', async (t) => {
  stubFetch(t, {
    'PKN.WA': chartResponse({ regularMarketPrice: 100, chartPreviousClose: 99, regularMarketVolume: 1000 }),
  });

  const quotes = await fetchQuotes(['pkn', 'missing']);
  assert.equal(quotes.length, 1);
  assert.equal(quotes[0].symbol, 'pkn');
});
