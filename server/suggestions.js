const { sma, rsi, momentum, pctChange } = require('./indicators');

function analyzeHistory(history) {
  const closes = history.map((h) => h.close);
  const volumes = history.map((h) => h.volume);
  const last = history[history.length - 1] || null;
  const prev = history[history.length - 2] || null;

  return {
    lastClose: last ? last.close : null,
    lastDate: last ? last.date : null,
    dailyChange: last && prev ? pctChange(last.close, prev.close) : null,
    sma20: sma(closes, 20),
    sma50: sma(closes, 50),
    rsi14: rsi(closes, 14),
    avgVol20: sma(volumes, 20),
    lastVolume: last ? last.volume : null,
    momentum5: momentum(closes, 5),
  };
}

function scoreStock(a) {
  const reasons = [];
  let score = 0;

  if (a.sma20 != null && a.sma50 != null && a.lastClose != null) {
    if (a.lastClose > a.sma50 && a.sma20 > a.sma50) {
      score += 2;
      reasons.push('Trend wzrostowy: cena powyżej SMA50, a SMA20 powyżej SMA50.');
    } else if (a.lastClose < a.sma50 && a.sma20 < a.sma50) {
      score -= 1;
      reasons.push('Trend spadkowy: cena poniżej SMA50, a SMA20 poniżej SMA50.');
    }
  }

  if (a.lastVolume != null && a.avgVol20 != null && a.avgVol20 > 0) {
    const ratio = a.lastVolume / a.avgVol20;
    if (ratio >= 1.5) {
      score += 1;
      reasons.push(`Wolumen ${ratio.toFixed(1)}x wyższy niż średnia z 20 sesji – wzmożone zainteresowanie.`);
    }
  }

  if (a.rsi14 != null) {
    if (a.rsi14 < 30) {
      score += 1;
      reasons.push(`RSI(14) = ${a.rsi14.toFixed(0)} – spółka wyprzedana, możliwe odbicie.`);
    } else if (a.rsi14 > 70) {
      score -= 1;
      reasons.push(`RSI(14) = ${a.rsi14.toFixed(0)} – spółka wykupiona, podwyższone ryzyko korekty.`);
    }
  }

  if (a.momentum5 != null && a.momentum5 > 3) {
    score += 1;
    reasons.push(`Wzrost o ${a.momentum5.toFixed(1)}% w ciągu ostatnich 5 sesji – silne momentum.`);
  }

  return { score, reasons };
}

function buildSuggestions(stocksWithHistory, topN = 8) {
  const analyzed = stocksWithHistory.map(({ symbol, name, history }) => {
    const a = analyzeHistory(history);
    const { score, reasons } = scoreStock(a);
    return { symbol, name, ...a, score, reasons };
  });

  return analyzed
    .filter((s) => s.reasons.length > 0)
    .sort((x, y) => y.score - x.score)
    .slice(0, topN);
}

module.exports = { analyzeHistory, scoreStock, buildSuggestions };
