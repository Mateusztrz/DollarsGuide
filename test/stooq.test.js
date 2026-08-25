const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, toNum, fetchQuotes } = require('../server/stooq');

test('parseCsv splits lines and columns', () => {
  const csv =
    'Symbol,Data,Czas,Otwarcie,Najwyzszy,Najnizszy,Zamkniecie,Wolumen\n' +
    'PKN,2024-06-03,17:00:03,63.50,64.10,63.20,63.90,987654';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[1], ['PKN', '2024-06-03', '17:00:03', '63.50', '64.10', '63.20', '63.90', '987654']);
});

test('toNum parses numeric strings and rejects invalid values', () => {
  assert.equal(toNum('63.50'), 63.5);
  assert.equal(toNum('N/D'), null);
  assert.equal(toNum(undefined), null);
});

test('fetchQuotes requests comma-separated symbols without encoding the comma', async (t) => {
  let requestedUrl;
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    requestedUrl = url;
    const csv = 'Symbol,Data,Czas,Otwarcie,Najwyzszy,Najnizszy,Zamkniecie,Wolumen\nPKN,2024-06-03,17:00:03,63.50,64.10,63.20,63.90,987654';
    return { ok: true, text: async () => csv };
  };
  t.after(() => {
    global.fetch = originalFetch;
  });

  await fetchQuotes(['pkn', 'pko']);

  // Regression: encodeURIComponent on the whole joined string turns ','
  // into '%2C', which Stooq treats as one unknown symbol and 404s on.
  assert.ok(requestedUrl.includes('s=pkn,pko'), `expected unencoded comma in ${requestedUrl}`);
  assert.ok(!requestedUrl.includes('%2C'), `did not expect an encoded comma in ${requestedUrl}`);
});
