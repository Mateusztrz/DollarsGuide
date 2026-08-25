const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, toNum } = require('../server/stooq');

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
