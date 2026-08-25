const stooq = require('../server/stooq');
const yahoo = require('../server/yahoo');
const tickers = require('../server/tickers');
const { sma } = require('../server/indicators');
const { sendTelegramMessage } = require('./telegram');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const MIN_CHANGE_PCT = Number(process.env.MIN_CHANGE_PCT || 3);
const MIN_VOLUME_RATIO = Number(process.env.MIN_VOLUME_RATIO || 2);
const DRY_RUN = process.env.DRY_RUN === '1';

async function main() {
  if (!DRY_RUN && (!TOKEN || !CHAT_ID)) {
    throw new Error(
      'Brak TELEGRAM_BOT_TOKEN lub TELEGRAM_CHAT_ID w zmiennych środowiskowych (albo ustaw DRY_RUN=1, żeby tylko wypisać wiadomość).'
    );
  }

  // Stooq's live "last quote" endpoint is geo-restricted to Poland/EU (it
  // 404s from e.g. GitHub Actions runners), so live prices come from
  // Yahoo's chart API instead; Stooq below is only for historical/EOD data,
  // which isn't geo-restricted.
  const quotes = await yahoo.fetchQuotes(tickers.map((t) => t.symbol));
  if (!quotes.length) {
    // Zadanie odpala się co godzinę bez nadzoru — pojedynczy przejściowy
    // błąd sieci nie powinien oznaczać czerwonego joba co godzinę.
    console.warn('Nie udało się pobrać notowań z Yahoo Finance, pomijam tę turę.');
    return;
  }

  const historyResults = await Promise.allSettled(
    tickers.map(async (t) => ({ symbol: t.symbol, history: await stooq.fetchHistory(t.symbol, 30) }))
  );

  const avgVolBySymbol = new Map();
  historyResults.forEach((r) => {
    if (r.status === 'fulfilled') {
      avgVolBySymbol.set(r.value.symbol, sma(r.value.history.map((h) => h.volume), 20));
    }
  });

  const byName = new Map(tickers.map((t) => [t.symbol, t.name]));

  const movers = quotes
    .map((q) => {
      const avgVol = avgVolBySymbol.get(q.symbol);
      const volRatio = avgVol && q.volume != null ? q.volume / avgVol : null;
      return { ...q, name: byName.get(q.symbol) || q.symbol.toUpperCase(), volRatio };
    })
    .filter(
      (q) =>
        (q.changePct != null && Math.abs(q.changePct) >= MIN_CHANGE_PCT) ||
        (q.volRatio != null && q.volRatio >= MIN_VOLUME_RATIO)
    )
    .sort((a, b) => Math.abs(b.changePct || 0) - Math.abs(a.changePct || 0));

  const message = formatMessage(movers);

  if (DRY_RUN) {
    console.log('--- DRY RUN: treść wiadomości ---');
    console.log(message);
    return;
  }

  if (!movers.length) {
    console.log('Brak istotnych ruchów w tej chwili — nie wysyłam wiadomości (bez spamu).');
    return;
  }

  await sendTelegramMessage(TOKEN, CHAT_ID, message);
  console.log(`Wysłano alert śróddzienny: ${movers.length} spółek.`);
}

function formatMessage(movers) {
  const time = new Date().toLocaleString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  if (!movers.length) {
    return `⚡ DollarsGuide – ruchy śróddzienne (${time})\n\nBrak istotnych ruchów w tej chwili.`;
  }
  const lines = movers.map((m) => {
    const parts = [`${m.name} (${m.symbol.toUpperCase()}): ${m.price ?? '–'} PLN`];
    if (m.changePct != null) parts.push(`zmiana dziś: ${m.changePct > 0 ? '+' : ''}${m.changePct.toFixed(1)}%`);
    if (m.volRatio != null && m.volRatio >= MIN_VOLUME_RATIO) parts.push(`wolumen ${m.volRatio.toFixed(1)}x śr.`);
    return parts.join(' | ');
  });
  return (
    `⚡ DollarsGuide – ruchy śróddzienne (${time})\n\n` +
    lines.join('\n') +
    '\n\n⚠️ Dane z darmowego API mogą być opóźnione i to nie jest porada inwestycyjna — traktuj to jako sygnał do własnej weryfikacji, nie gotową rekomendację.'
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { formatMessage };
