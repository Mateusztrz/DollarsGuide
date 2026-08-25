const stooq = require('../server/stooq');
const { loadLog, saveLog } = require('./suggestions-log');

const SESSIONS_AHEAD = Number(process.env.EVALUATE_AFTER_SESSIONS || 5);

// Zwraca wynik oceny wpisu, jeśli w historii jest już wystarczająco dużo
// sesji po dniu sugestii (idx sesji sugestii + sessionsAhead musi istnieć),
// albo null, jeśli jeszcze za wcześnie (albo data sugestii wypadła z okna
// pobranej historii).
function evaluateEntry(entry, history, sessionsAhead) {
  const idx = history.findIndex((h) => h.date === entry.date);
  if (idx === -1) return null;
  const targetIdx = idx + sessionsAhead;
  if (targetIdx >= history.length) return null;

  const bar = history[targetIdx];
  const returnPct = ((bar.close - entry.priceAtSuggestion) / entry.priceAtSuggestion) * 100;
  return {
    evaluatedDate: bar.date,
    sessionsAhead,
    priceAfter: bar.close,
    returnPct,
    hit: returnPct > 0,
  };
}

async function main() {
  const log = loadLog();
  const pending = log.filter((e) => !e.outcome);
  if (!pending.length) {
    console.log('Brak wpisów do oceny.');
    return;
  }

  const symbols = [...new Set(pending.map((e) => e.symbol))];
  const historyBySymbol = new Map();
  for (const symbol of symbols) {
    try {
      historyBySymbol.set(symbol, await stooq.fetchHistory(symbol, 60));
    } catch (err) {
      console.warn(`Nie udało się pobrać historii dla ${symbol}: ${err.message}`);
    }
  }

  let evaluated = 0;
  for (const entry of pending) {
    const history = historyBySymbol.get(entry.symbol);
    if (!history) continue;
    const outcome = evaluateEntry(entry, history, SESSIONS_AHEAD);
    if (outcome) {
      entry.outcome = outcome;
      evaluated++;
    }
  }

  if (evaluated > 0) saveLog(log);
  console.log(`Oceniono ${evaluated} z ${pending.length} oczekujących wpisów.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { evaluateEntry };
