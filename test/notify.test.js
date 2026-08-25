const test = require('node:test');
const assert = require('node:assert/strict');
const { formatMessage } = require('../scripts/notify-telegram');

test('formatMessage reports no signals when list is empty', () => {
  const msg = formatMessage([]);
  assert.match(msg, /Brak wyraźnych sygnałów/);
});

test('formatMessage lists each suggestion with its reasons and a disclaimer', () => {
  const msg = formatMessage([
    { name: 'Orlen', symbol: 'pkn', score: 3, reasons: ['Trend wzrostowy.', 'Silne momentum.'] },
  ]);
  assert.match(msg, /Orlen \(PKN\) — wynik: 3/);
  assert.match(msg, /Trend wzrostowy\./);
  assert.match(msg, /nie jest porada inwestycyjna/);
});

test('formatMessage appends a stats line when stats are available', () => {
  const msg = formatMessage([], { total: 12, hits: 8, hitRate: 66.6666, avgReturnPct: 1.2345 });
  assert.match(msg, /Skuteczność \(12 ocenionych sugestii/);
  assert.match(msg, /67% trafień/);
  assert.match(msg, /\+1\.2%/);
});
