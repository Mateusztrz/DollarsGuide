const quotesBody = document.getElementById('quotesBody');
const suggestionsEl = document.getElementById('suggestions');
const suggestionsUpdated = document.getElementById('suggestionsUpdated');
const refreshBtn = document.getElementById('refreshBtn');
const detailSection = document.getElementById('detail-section');
const detailTitle = document.getElementById('detailTitle');
const detailStats = document.getElementById('detailStats');
const closeDetailBtn = document.getElementById('closeDetail');
const chartEl = document.getElementById('chart');

const fmt = (n, digits = 2) => (n == null ? '–' : n.toFixed(digits));

async function loadQuotes() {
  quotesBody.innerHTML = '<tr><td colspan="5">Ładowanie…</td></tr>';
  try {
    const res = await fetch('/api/quotes');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Błąd pobierania danych');
    renderQuotes(data);
  } catch (err) {
    quotesBody.innerHTML = `<tr><td colspan="5">Błąd: ${err.message}</td></tr>`;
  }
}

function renderQuotes(quotes) {
  quotesBody.innerHTML = '';
  quotes.forEach((q) => {
    const change = q.close != null && q.open ? ((q.close - q.open) / q.open) * 100 : null;
    const tr = document.createElement('tr');
    tr.className = 'clickable';
    tr.innerHTML = `
      <td>${q.name}</td>
      <td>${q.symbol.toUpperCase()}</td>
      <td>${fmt(q.close)}</td>
      <td class="${changeClass(change)}">${change != null ? fmt(change) + '%' : '–'}</td>
      <td>${q.volume != null ? q.volume.toLocaleString('pl-PL') : '–'}</td>
    `;
    tr.addEventListener('click', () => openDetail(q.symbol, q.name));
    quotesBody.appendChild(tr);
  });
}

function changeClass(change) {
  if (change == null) return '';
  return change >= 0 ? 'positive' : 'negative';
}

async function loadSuggestions() {
  suggestionsEl.innerHTML = 'Ładowanie…';
  try {
    const res = await fetch('/api/suggestions');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Błąd pobierania sugestii');
    renderSuggestions(data);
  } catch (err) {
    suggestionsEl.innerHTML = `Błąd: ${err.message}`;
  }
}

function renderSuggestions(data) {
  suggestionsUpdated.textContent = 'Zaktualizowano: ' + new Date(data.generatedAt).toLocaleString('pl-PL');
  if (!data.suggestions.length) {
    suggestionsEl.innerHTML = '<p>Brak wyraźnych sygnałów w tej chwili.</p>';
    return;
  }
  suggestionsEl.innerHTML = '';
  data.suggestions.forEach((s) => {
    const card = document.createElement('div');
    card.className = 'card ' + (s.score > 0 ? 'score-positive' : s.score < 0 ? 'score-negative' : '');
    card.innerHTML = `
      <div class="card-header">
        <strong>${s.name}</strong>
        <span class="badge">${s.symbol.toUpperCase()}</span>
        <span class="score">wynik: ${s.score}</span>
      </div>
      <ul>${s.reasons.map((r) => `<li>${r}</li>`).join('')}</ul>
    `;
    card.addEventListener('click', () => openDetail(s.symbol, s.name));
    suggestionsEl.appendChild(card);
  });
}

async function openDetail(symbol, name) {
  detailSection.classList.remove('hidden');
  detailTitle.textContent = name;
  detailStats.textContent = 'Ładowanie…';
  chartEl.innerHTML = '';
  try {
    const res = await fetch(`/api/history/${symbol}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Błąd pobierania historii');
    drawChart(data.history);
    renderStats(data.analysis);
  } catch (err) {
    detailStats.textContent = `Błąd: ${err.message}`;
  }
  detailSection.scrollIntoView({ behavior: 'smooth' });
}

function renderStats(a) {
  detailStats.innerHTML = `
    <p>Ostatni kurs zamknięcia: <strong>${fmt(a.lastClose)}</strong> (${a.lastDate || '–'})</p>
    <p>Zmiana dzienna: <strong>${a.dailyChange != null ? fmt(a.dailyChange) + '%' : '–'}</strong></p>
    <p>SMA20 / SMA50: ${fmt(a.sma20)} / ${fmt(a.sma50)}</p>
    <p>RSI(14): ${fmt(a.rsi14, 0)}</p>
    <p>Momentum (5 sesji): ${a.momentum5 != null ? fmt(a.momentum5) + '%' : '–'}</p>
  `;
}

function drawChart(history) {
  const closes = history.map((h) => h.close).filter((v) => v != null);
  if (closes.length < 2) {
    chartEl.innerHTML = '<text x="10" y="20" fill="currentColor">Za mało danych do wykresu</text>';
    return;
  }
  const width = 800;
  const height = 220;
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const stepX = width / (closes.length - 1);
  const points = closes
    .map((c, i) => {
      const x = i * stepX;
      const y = height - ((c - min) / range) * (height - 20) - 10;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  chartEl.innerHTML = `<polyline points="${points}" fill="none" stroke="#2563eb" stroke-width="2" />`;
}

refreshBtn.addEventListener('click', () => {
  loadQuotes();
  loadSuggestions();
});
closeDetailBtn.addEventListener('click', () => detailSection.classList.add('hidden'));

loadQuotes();
loadSuggestions();
setInterval(() => {
  loadQuotes();
  loadSuggestions();
}, 5 * 60 * 1000);
