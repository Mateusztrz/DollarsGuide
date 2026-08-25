const test = require('node:test');
const assert = require('node:assert/strict');
const { buildNewEntries } = require('../scripts/log-suggestions');

function suggestion(overrides) {
  return {
    symbol: 'pkn',
    name: 'Orlen',
    score: 3,
    reasons: ['Trend wzrostowy.'],
    lastClose: 152.5,
    lastDate: '2026-08-25',
    ...overrides,
  };
}

test('buildNewEntries creates a log entry from a suggestion', () => {
  const entries = buildNewEntries([suggestion()], []);
  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0], {
    date: '2026-08-25',
    symbol: 'pkn',
    name: 'Orlen',
    score: 3,
    reasons: ['Trend wzrostowy.'],
    priceAtSuggestion: 152.5,
    outcome: null,
  });
});

test('buildNewEntries skips a suggestion already logged for that date+symbol', () => {
  const existing = [{ date: '2026-08-25', symbol: 'pkn' }];
  const entries = buildNewEntries([suggestion()], existing);
  assert.equal(entries.length, 0);
});

test('buildNewEntries skips suggestions missing price or date', () => {
  const entries = buildNewEntries([suggestion({ lastClose: null }), suggestion({ lastDate: null })], []);
  assert.equal(entries.length, 0);
});
