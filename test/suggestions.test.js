const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeHistory, scoreStock } = require('../server/suggestions');

function makeHistory(closes, volume = 1000) {
  return closes.map((c, i) => ({
    date: `2024-01-${String(i + 1).padStart(2, '0')}`,
    open: c,
    high: c,
    low: c,
    close: c,
    volume,
  }));
}

test('scoreStock rewards an uptrend above SMA50', () => {
  const closes = Array.from({ length: 60 }, (_, i) => 50 + i * 0.5);
  const a = analyzeHistory(makeHistory(closes));
  const { score, reasons } = scoreStock(a);
  assert.ok(score > 0);
  assert.ok(reasons.some((r) => r.includes('Trend wzrostowy')));
});

test('scoreStock flags overbought RSI', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i * 2);
  const a = analyzeHistory(makeHistory(closes));
  const { reasons } = scoreStock(a);
  assert.ok(reasons.some((r) => r.includes('wykupiona')));
});

test('scoreStock flags a volume spike', () => {
  // Alternating closes keep RSI near neutral and sma50 undefined (only 25
  // points), so the only active signal is the volume spike on the last day.
  const closes = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? 100 : 101));
  const history = makeHistory(closes, 1000);
  history[history.length - 1].volume = 3000;
  const a = analyzeHistory(history);
  const { score, reasons } = scoreStock(a);
  assert.ok(score >= 1);
  assert.ok(reasons.some((r) => r.includes('Wolumen')));
});
