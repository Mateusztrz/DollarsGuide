function sma(values, period) {
  if (values.length < period) return null;
  const slice = values.slice(values.length - period);
  const sum = slice.reduce((a, b) => a + b, 0);
  return sum / period;
}

function rsi(closes, period = 14) {
  if (closes.length < period + 1) return null;
  const recent = closes.slice(closes.length - period - 1);
  let gains = 0;
  let losses = 0;
  for (let i = 1; i < recent.length; i++) {
    const diff = recent[i] - recent[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function pctChange(current, previous) {
  if (previous == null || current == null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

function momentum(closes, period) {
  if (closes.length < period + 1) return null;
  const past = closes[closes.length - 1 - period];
  const now = closes[closes.length - 1];
  return pctChange(now, past);
}

module.exports = { sma, rsi, pctChange, momentum };
