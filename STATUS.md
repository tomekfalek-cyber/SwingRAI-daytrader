# SwingRAI-daytrader — status (2026-12)

## Co działa (GitHub Pages)

- UI dashboard (paper): pary BTC/ETH/SOL/XRP/PEPE, limity ryzyka, log
- Moduł `crypto-edge.js` (filtr R:R / wolumen / momentum)
- **Paper market fallback** `crypto-paper-market.js` — ceny z Binance Vision gdy Worker OFFLINE
- Silnik `worker.js` w repo (Cloudflare Worker: skan, KV, Revolut X Ed25519)
- Testy: `npm test`, `npm run validate:demo`

## Czego brakuje (blokery realnego bota)

| Brak | Skutek |
|------|--------|
| **Wdrożony Cloudflare Worker** | Domyślny URL `swingai-revolut.tomek-falek.workers.dev` → **404**. Bez Workera: OFFLINE, brak skanu TF, brak egzekucji |
| **KV `SWINGAI_REVOLUT_KV`** | Brak trwałego state/config/PIN |
| **Sekrety Revolut X** (API key + Ed25519) | Brak LIVE zleceń na Revolut X |
| **AUTH_SECRET / PIN** | Ochrona endpointów workera |
| **Telegram (opcjonalnie)** | Brak alertów |
| **Udowodniona przewaga** | `validate:demo` na syntetyce: średnia R ujemna — **nie handluj LIVE** bez walk-forward na realnych świecach |

## Jak uruchomić pełnego bota

1. Cloudflare → utwórz Worker, wklej `worker.js` z `main`
2. Podłącz KV namespace `SWINGAI_REVOLUT_KV`
3. Ustaw secrets: klucze Revolut X, `AUTH_SECRET`
4. Deploy → skopiuj URL Workera
5. Dashboard → **Konfiguracja** → wklej Worker URL + auth
6. Tryb najpierw **PAPER**, potem LIVE dopiero po dodatnim edge-report

## Paper bez Workera

Po odświeżeniu Pages powinien załadować się badge **PAPER MARKET** (ceny Binance Vision).
To **nie** zastępuje skanera SMC ani egzekucji — tylko podgląd cen.

## Linki

- Pages: https://tomekfalek-cyber.github.io/SwingRAI-daytrader/
- Repo: https://github.com/tomekfalek-cyber/SwingRAI-daytrader
