const stooq = require('../server/stooq');
const tickers = require('../server/tickers');
const { buildSuggestions } = require('../server/suggestions');
const { loadLog, saveLog } = require('./suggestions-log');

const MIN_SCORE = Number(process.env.MIN_SCORE || 2);

// Zapisuje tylko sugestie z sesji, które jeszcze nie są w logu (po dacie
// sesji + symbolu), żeby wielokrotne uruchomienie w tym samym dniu nie
// dublowało wpisów.
function buildNewEntries(suggestions, existingLog) {
  const existingKeys = new Set(existingLog.map((e) => `${e.date}:${e.symbol}`));
  return suggestions
    .filter((s) => s.lastDate && s.lastClose != null && !existingKeys.has(`${s.lastDate}:${s.symbol}`))
    .map((s) => ({
      date: s.lastDate,
      symbol: s.symbol,
      name: s.name,
      score: s.score,
      reasons: s.reasons,
      priceAtSuggestion: s.lastClose,
      outcome: null,
    }));
}

async function main() {
  const withHistory = await Promise.allSettled(
    tickers.map(async (t) => ({
      symbol: t.symbol,
      name: t.name,
      history: await stooq.fetchHistory(t.symbol, 180),
    }))
  );

  const usable = withHistory
    .filter((r) => r.status === 'fulfilled' && r.value.history.length > 20)
    .map((r) => r.value);

  const suggestions = buildSuggestions(usable, 20).filter((s) => s.score >= MIN_SCORE);
  const log = loadLog();
  const newEntries = buildNewEntries(suggestions, log);

  if (newEntries.length) {
    saveLog([...log, ...newEntries]);
  }
  console.log(`Dodano ${newEntries.length} nowych wpisów do logu sugestii (próg wyniku >= ${MIN_SCORE}).`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { buildNewEntries };
