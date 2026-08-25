# DollarsGuide

Aplikacja śledząca notowania spółek z GPW i generująca automatyczne, regułowe
"pomysły inwestycyjne" na bazie prostej analizy technicznej.

> ⚠️ **To nie jest porada inwestycyjna.** Sugestie w aplikacji to wynik prostych
> reguł (trend względem średnich kroczących, RSI, wolumen, momentum), nie
> rekomendacje maklerskie ani doradztwo w rozumieniu przepisów prawa.
> Inwestowanie w akcje wiąże się z ryzykiem utraty części lub całości kapitału.

## Jak to działa

- **Dane**: notowania pobierane są na żądanie z darmowego, publicznego API
  [stooq.pl](https://stooq.pl) (bez klucza API) — kursy bieżące/ostatnie
  (`/q/l/...`) i dzienne dane historyczne (`/q/d/l/...`). Dane są cache'owane
  w pamięci procesu (5 min dla notowań, 60 min dla historii), żeby nie
  odpytywać Stooq zbyt często.
- **Wskaźniki** (`server/indicators.js`): SMA20, SMA50, RSI(14), momentum 5-sesyjne,
  zmiana dzienna.
- **Silnik sugestii** (`server/suggestions.js`): dla każdej spółki liczy prosty
  wynik punktowy na podstawie reguł, np.:
  - cena > SMA50 i SMA20 > SMA50 → trend wzrostowy (+2),
  - wolumen ≥ 1.5x średniej z 20 sesji → wzmożone zainteresowanie (+1),
  - RSI(14) < 30 → wyprzedanie, możliwe odbicie (+1),
  - RSI(14) > 70 → wykupienie, podwyższone ryzyko (-1),
  - wzrost > 3% w 5 sesji → silne momentum (+1).

  Spółki są sortowane malejąco po wyniku i pokazywane jako karty z listą
  konkretnych powodów (nie jako gołe "kup/sprzedaj").
- **Lista spółek** (`server/tickers.js`): domyślnie ~20 dużych, płynnych
  spółek z GPW. Skład głównych indeksów zmienia się okresowo — warto
  samodzielnie zweryfikować i zaktualizować listę co jakiś czas.

## Uruchomienie lokalne

Wymagany Node.js ≥ 18 (potrzebny wbudowany `fetch`).

```bash
npm install
npm start
```

Aplikacja wystartuje na `http://localhost:3000`.

## Testy

```bash
npm test
```

Testy (`node --test`) sprawdzają logikę wskaźników, parsowanie CSV ze Stooq
oraz silnik sugestii na przykładowych danych — bez łączenia się z siecią.

## API

- `GET /api/tickers` — lista śledzonych spółek.
- `GET /api/quotes` — bieżące/ostatnie notowania wszystkich śledzonych spółek.
- `GET /api/history/:symbol` — dzienna historia (do 180 sesji) + wyliczone
  wskaźniki dla jednej spółki.
- `GET /api/suggestions` — ranking spółek wg silnika sugestii wraz z
  obowiązkowym zastrzeżeniem prawnym (`disclaimer`).

## Powiadomienia na Telegramie

Skrypt `scripts/notify-telegram.js` liczy codzienny ranking sugestii i wysyła
go jako wiadomość na Telegram. Domyślnie w repo skonfigurowany jest workflow
GitHub Actions (`.github/workflows/telegram-notify.yml`), który uruchamia go
automatycznie w dni robocze krótko po zamknięciu sesji GPW — **nie musisz nic
u siebie hostować, GitHub robi to za darmo w tle**.

### 1. Załóż bota na Telegramie

1. Napisz do [@BotFather](https://t.me/BotFather) na Telegramie, wyślij `/newbot`
   i podążaj za instrukcjami (nazwa, unikalny login kończący się na `bot`).
2. Zapisz otrzymany **token** (wygląda jak `123456789:AAExampleTokenXYZ`).
3. Napisz `/start` (albo dowolną wiadomość) do swojego nowego bota — bez tego
   Telegram nie pozwoli mu wysłać Ci wiadomości jako pierwszej.
4. Znajdź swój **chat_id**: wejdź w przeglądarce na
   `https://api.telegram.org/bot<TWÓJ_TOKEN>/getUpdates` (podmień `<TWÓJ_TOKEN>`)
   i odczytaj wartość `"chat":{"id": ...}` z odpowiedzi JSON. Alternatywnie
   napisz do [@userinfobot](https://t.me/userinfobot), który od razu poda Twoje ID.

### 2. Dodaj sekrety w repozytorium na GitHubie

W repo: **Settings → Secrets and variables → Actions → New repository secret**:

- `TELEGRAM_BOT_TOKEN` — token z kroku 1.
- `TELEGRAM_CHAT_ID` — Twoje ID z kroku 1.

Opcjonalnie w zakładce **Variables** możesz dodać `MIN_SCORE` (domyślnie `2`),
czyli minimalny wynik sugestii, od którego spółka trafia do powiadomienia.

### 3. Przetestuj

- Ręczne uruchomienie: w GitHubie wejdź w **Actions → Telegram GPW digest →
  Run workflow**.
- Lokalnie bez wysyłki (tylko podgląd treści w terminalu):
  ```bash
  DRY_RUN=1 npm run notify
  ```
- Lokalnie z realną wysyłką:
  ```bash
  TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run notify
  ```

Harmonogram (`cron: '30 16 * * 1-5'`) to 16:30 UTC w dni robocze — w praktyce
krótko po zamknięciu sesji GPW (17:00 czasu polskiego); możesz go zmienić
w pliku workflow.

## Wdrożenie

To zwykła aplikacja Node/Express (serwer + statyczny frontend w `public/`),
więc działa na dowolnym hostingu obsługującym długo działający proces Node
(np. Render, Railway, Fly.io, VPS). Nie wymaga bazy danych ani zmiennych
środowiskowych poza opcjonalnym `PORT`.

**Uwaga**: to repozytorium było rozwijane w środowisku, w którym dostęp do
`stooq.pl` był zablokowany przez politykę sieciową sandboxa, więc realne
pobieranie danych nie mogło zostać przetestowane end-to-end w tamtym miejscu.
Logika parsowania CSV i wskaźników jest pokryta testami jednostkowymi na
przykładowych danych — po wdrożeniu w normalnym środowisku z dostępem do
internetu warto zweryfikować `/api/quotes` i `/api/suggestions` na żywo.

## Ograniczenia

- Dane ze Stooq to notowania dzienne (EOD) / ostatnie dostępne, nie dane
  transakcyjne w czasie rzeczywistym.
- Silnik sugestii to proste reguły techniczne — nie uwzględnia fundamentów
  spółki, wiadomości, sentymentu rynkowego ani ryzyka makro.
- Aplikacja nie jest firmą inwestycyjną i nie świadczy usług doradztwa
  inwestycyjnego w rozumieniu ustawy o obrocie instrumentami finansowymi.
