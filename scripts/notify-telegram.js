const stooq = require('../server/stooq');
const tickers = require('../server/tickers');
const { buildSuggestions } = require('../server/suggestions');
const { sendTelegramMessage } = require('./telegram');
const { loadLog } = require('./suggestions-log');
const { computeStats } = require('./stats');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const MIN_SCORE = Number(process.env.MIN_SCORE || 2);
const DRY_RUN = process.env.DRY_RUN === '1';

async function main() {
  if (!DRY_RUN && (!TOKEN || !CHAT_ID)) {
    throw new Error(
      'Brak TELEGRAM_BOT_TOKEN lub TELEGRAM_CHAT_ID w zmiennych środowiskowych (albo ustaw DRY_RUN=1, żeby tylko wypisać wiadomość).'
    );
  }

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

  const failed = withHistory.filter((r) => r.status === 'rejected');
  if (failed.length) {
    console.warn(`Nie udało się pobrać danych dla ${failed.length}/${tickers.length} spółek.`);
  }

  const suggestions = buildSuggestions(usable, 20).filter((s) => s.score >= MIN_SCORE);
  const stats = computeStats(loadLog());
  const message = formatMessage(suggestions, stats);

  if (DRY_RUN) {
    console.log('--- DRY RUN: treść wiadomości ---');
    console.log(message);
    return;
  }

  await sendTelegramMessage(TOKEN, CHAT_ID, message);
  console.log(`Wysłano powiadomienie na Telegram: ${suggestions.length} sugestii (próg wyniku >= ${MIN_SCORE}).`);
}

function formatMessage(suggestions, stats) {
  const date = new Date().toLocaleDateString('pl-PL');
  const statsLine = formatStatsLine(stats);

  if (!suggestions.length) {
    return `📊 DollarsGuide – ${date}\n\nBrak wyraźnych sygnałów o wyniku >= ${MIN_SCORE} dzisiaj.${statsLine}`;
  }
  const lines = suggestions.map((s) => {
    const reasons = s.reasons.map((r) => `   • ${r}`).join('\n');
    return `${s.name} (${s.symbol.toUpperCase()}) — wynik: ${s.score}\n${reasons}`;
  });
  return (
    `📊 DollarsGuide – ${date}\n\n` +
    lines.join('\n\n') +
    '\n\n⚠️ To nie jest porada inwestycyjna, tylko automatyczne wskazania na bazie prostych reguł technicznych. Inwestujesz na własne ryzyko.' +
    statsLine
  );
}

function formatStatsLine(stats) {
  if (!stats) return '';
  const sign = stats.avgReturnPct >= 0 ? '+' : '';
  return (
    `\n\n📈 Skuteczność (${stats.total} ocenionych sugestii z historii): ` +
    `${stats.hitRate.toFixed(0)}% trafień, śr. zwrot ${sign}${stats.avgReturnPct.toFixed(1)}%.`
  );
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { formatMessage };
