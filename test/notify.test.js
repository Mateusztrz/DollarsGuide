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
