const test = require('node:test');
const assert = require('node:assert/strict');
const { formatMessage } = require('../scripts/notify-telegram-intraday');

test('formatMessage reports no movers when list is empty', () => {
  const msg = formatMessage([]);
  assert.match(msg, /Brak istotnych ruchów/);
});

test('formatMessage lists movers with change and volume ratio', () => {
  const msg = formatMessage([
    { name: 'Orlen', symbol: 'pkn', price: 65.2, changePct: 4.3, volRatio: 2.5 },
  ]);
  assert.match(msg, /Orlen \(PKN\): 65\.2 PLN/);
  assert.match(msg, /\+4\.3%/);
  assert.match(msg, /2\.5x śr\./);
  assert.match(msg, /nie jest porada inwestycyjna/);
});
