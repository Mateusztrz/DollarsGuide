# DollarsGuide

Aplikacja śledząca notowania spółek z GPW i generująca automatyczne, regułowe
"pomysły inwestycyjne" na bazie prostej analizy technicznej.

> ⚠️ **To nie jest porada inwestycyjna.** Sugestie w aplikacji to wynik prostych
> reguł (trend względem średnich kroczących, RSI, wolumen, momentum), nie
> rekomendacje maklerskie ani doradztwo w rozumieniu przepisów prawa.
> Inwestowanie w akcje wiąże się z ryzykiem utraty części lub całości kapitału.

## Jak to działa

- **Dane**: historia dzienna (do wskaźników i digestu) pochodzi z darmowego,
  publicznego API [stooq.pl](https://stooq.pl) (`/q/d/l/...`, bez klucza).
  Żywe/bieżące notowania (`/api/quotes`, alerty śróddzienne) pochodzą z
  nieoficjalnego, ale szeroko używanego API Yahoo Finance
  (`query1.finance.yahoo.com/v8/finance/chart/{SYMBOL}.WA`) — **Stooq
  celowo nie jest tu używany**: jego endpoint "ostatniej ceny" (`/q/l/...`)
  jest geoblokowany i działa tylko z adresów IP z Polski/UE (np. z serwerów
  GitHub Actions czy hostingu poza PL dostaniesz 404). Dane są cache'owane
  w pamięci procesu (5 min dla notowań, 60 min dla historii).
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

## Log skuteczności sugestii

Silnik sugestii to zestaw reguł, więc warto wiedzieć, czy w praktyce działa,
zamiast zgadywać. Każde uruchomienie digestu dziennego (workflow
`telegram-notify.yml`) dokłada do tego trzy kroki:

1. **`scripts/log-suggestions.js`** — dopisuje dzisiejsze sugestie (spółka,
   wynik, powody, cena w dniu sugestii) do `data/suggestions-log.json`.
2. **`scripts/evaluate-suggestions.js`** — sprawdza wpisy sprzed
   `EVALUATE_AFTER_SESSIONS` sesji (domyślnie 5, czyli ~tydzień handlowy) i
   dopisuje im wynik: cenę po tylu sesjach, zwrot % i czy to było trafienie
   (zwrot dodatni).
3. Zaktualizowany plik jest **commitowany z powrotem do repo** przez sam
   workflow (stąd `permissions: contents: write` i krok `git push` na końcu)
   — dzięki temu dane przeżywają kolejne, osobne uruchomienia GitHub Actions.

Codzienny digest na Telegramie dolicza do wiadomości linijkę skuteczności
(„📈 Skuteczność (N ocenionych sugestii z historii): X% trafień, śr. zwrot
±Y%”), gdy w logu jest już choć jeden oceniony wpis. Cały log jest zwykłym
plikiem JSON w repo, więc możesz go też przejrzeć czy przeanalizować ręcznie.

Uwaga: to licznik trafień prostych reguł technicznych, nie żadna gwarancja —
mała próbka na start będzie miała duży rozrzut; sensowne wnioski pojawią się
po dłuższym czasie zbierania danych.

## Powiadomienia na Telegramie

Są dwa niezależne mechanizmy — oba jako workflowy GitHub Actions, więc **nic
nie musisz u siebie hostować**:

1. **Digest dzienny** (`scripts/notify-telegram.js`,
   `.github/workflows/telegram-notify.yml`) — raz w dni robocze, krótko po
   zamknięciu sesji GPW, liczy pełny ranking sugestii (SMA/RSI/wolumen/momentum)
   i wysyła go zawsze, nawet gdy brak sygnałów (to jednocześnie potwierdzenie,
   że automat działa).
2. **Alerty śróddzienne** (`scripts/notify-telegram-intraday.js`,
   `.github/workflows/telegram-intraday.yml`) — co godzinę w oknie sesji GPW
   (dni robocze), sprawdza żywe notowania i wysyła wiadomość **tylko wtedy,
   gdy któraś spółka faktycznie mocno rusza** (domyślnie: zmiana ≥ 3% dziś
   lub wolumen ≥ 2x średniej z 20 sesji) — bez spamu "nic się nie dzieje" co
   godzinę. Progi ustawisz zmiennymi `MIN_CHANGE_PCT` i `MIN_VOLUME_RATIO`.

   Ważne ograniczenie: wskaźniki trendu (SMA/RSI) liczone są z danych
   dziennych i aktualizują się dopiero po zamknięciu sesji — alert
   śróddzienny bazuje więc na samej cenie/wolumenie z bieżącego dnia, nie na
   pełnej analizie technicznej. Dane ze Stooq mogą być też lekko opóźnione
   względem realnego rynku, więc to sygnał do własnej weryfikacji, a nie
   dane transakcyjne.

Oba skrypty korzystają z tych samych danych (`server/stooq.js`,
`server/tickers.js`) i wspólnej wysyłki (`scripts/telegram.js`).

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

Opcjonalnie w zakładce **Variables** (Settings → Secrets and variables →
Actions → tab „Variables”) możesz dodać:

- `MIN_SCORE` (domyślnie `2`) — próg wyniku sugestii dla digestu dziennego.
- `MIN_CHANGE_PCT` (domyślnie `3`) — próg zmiany % dla alertów śróddziennych.
- `MIN_VOLUME_RATIO` (domyślnie `2`) — próg wolumenu (x średnia z 20 sesji)
  dla alertów śróddziennych.
- `EVALUATE_AFTER_SESSIONS` (domyślnie `5`) — po ilu sesjach giełdowych
  sugestia dostaje ocenę skuteczności (patrz „Log skuteczności sugestii”).

Te same sekrety (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) obsługują oba
workflowy.

### 3. Przetestuj

- Ręczne uruchomienie: w GitHubie wejdź w **Actions**, wybierz
  **Telegram GPW digest** albo **Telegram GPW intraday alerts** → **Run workflow**.
  Przy digeście dziennym możesz przy okazji podać `min_score_override` (np.
  `-100`), żeby na tę jedną turę wymusić niższy próg i sprawdzić, że logowanie
  sugestii faktycznie działa, nawet gdy akurat żadna spółka nie spełnia
  domyślnego progu.
- Lokalnie bez wysyłki (tylko podgląd treści w terminalu):
  ```bash
  DRY_RUN=1 npm run notify            # digest dzienny
  DRY_RUN=1 npm run notify:intraday   # alerty śróddzienne
  ```
- Lokalnie z realną wysyłką:
  ```bash
  TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run notify
  TELEGRAM_BOT_TOKEN=... TELEGRAM_CHAT_ID=... npm run notify:intraday
  ```

Harmonogramy (w plikach workflow, w UTC):

- Digest dzienny: `30 16 * * 1-5` — 16:30 UTC w dni robocze, w praktyce
  krótko po zamknięciu sesji GPW (17:00 czasu polskiego).
- Alerty śróddzienne: `0 7-16 * * 1-5` — co godzinę, w dni robocze, w oknie
  obejmującym sesję GPW (9:00–17:00 czasu polskiego) z zapasem na przesunięcie
  czasu letniego/zimowego.

Możesz je zmienić bezpośrednio w plikach `.github/workflows/*.yml`.

## Wdrożenie

To zwykła aplikacja Node/Express (serwer + statyczny frontend w `public/`),
więc działa na dowolnym hostingu obsługującym długo działający proces Node
(np. Render, Railway, Fly.io, VPS). Nie wymaga bazy danych ani zmiennych
środowiskowych poza opcjonalnym `PORT`.

**Uwaga**: to repozytorium było rozwijane w środowisku, w którym dostęp do
`stooq.pl` był zablokowany przez politykę sieciową sandboxa — kod był więc
testowany jednostkowo na przykładowych danych lokalnie, a end-to-end na
żywych danych dopiero przez uruchomienia workflowów GitHub Actions (które
mają normalny dostęp do internetu). Właśnie tak wykryto i naprawiono realny
błąd (patrz „Ograniczenia” niżej: geoblokada Stooq) — jeśli hostujesz to
gdzie indziej niż GitHub Actions, warto raz zweryfikować `/api/quotes` i
`/api/suggestions` na żywo po wdrożeniu.

## Ograniczenia

- Dane historyczne ze Stooq to notowania dzienne (EOD), nie dane
  transakcyjne w czasie rzeczywistym.
- **Endpoint "ostatniej ceny" Stooq (`/q/l/...`) jest geoblokowany** — działa
  tylko z adresów IP z Polski/UE. Dlatego żywe notowania (`/api/quotes`,
  alerty śróddzienne) korzystają z nieoficjalnego API Yahoo Finance zamiast
  Stooq. To API nie ma formalnej dokumentacji/gwarancji stabilności i
  teoretycznie może się zmienić lub przestać działać bez ostrzeżenia — w
  razie problemów sprawdź najpierw `server/yahoo.js`.
- Silnik sugestii to proste reguły techniczne — nie uwzględnia fundamentów
  spółki, wiadomości, sentymentu rynkowego ani ryzyka makro.
- Aplikacja nie jest firmą inwestycyjną i nie świadczy usług doradztwa
  inwestycyjnego w rozumieniu ustawy o obrocie instrumentami finansowymi.
