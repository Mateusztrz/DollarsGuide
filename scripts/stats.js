function computeStats(log) {
  const evaluated = log.filter((e) => e.outcome);
  if (!evaluated.length) return null;

  const hits = evaluated.filter((e) => e.outcome.hit).length;
  const avgReturnPct = evaluated.reduce((sum, e) => sum + e.outcome.returnPct, 0) / evaluated.length;

  return {
    total: evaluated.length,
    hits,
    hitRate: (hits / evaluated.length) * 100,
    avgReturnPct,
  };
}

module.exports = { computeStats };
