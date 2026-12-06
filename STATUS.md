# SwingRAI — paper-first (bez Revolut)

## Zasada
Nie łącz Revolut X, dopóki **PAPER SIM** nie pokazuje stabilnie dodatniego avgR / PF.

## Na GitHub Pages
- Ceny: `crypto-paper-market.js` (Binance Vision)
- Symulacja: `crypto-paper-sim.js` (15m, TP 1.2% / SL 0.8%)
- Status: `GO-PAPER` | `PAPER-ONLY` | `NO-GO` — **nigdy auto LIVE**

## Kryteria
| Status | Warunek |
|--------|--------|
| GO-PAPER | n≥25, avgR>0.05, PF≥1.15, maxDD<12R |
| PAPER-ONLY | za mało danych lub na granicy |
| NO-GO | ujemne R / słaby PF — nie łącz konta |

## Revolut później
Worker + KV + API + forward na realnych świecach (~100 trade'ów).
