# SwingAI DayTrader — (AI Agent, Day Trading)
https://tomekfalek-cyber.github.io/SwingRAI-daytrader/

Agent AI do handlu **intraday** na Revolut X (SMC: Order Blocks, FVG, Liquidity Sweep, BoS/CHoCH).

## Status: TYLKO GitHub / GitHub Pages

Bez Cloudflare Workera funkcje handlowe nie działają — to oczekiwane.

## Ograniczenie — brak shortów

Revolut X = tylko spot. Sygnały SHORT są informacyjne (paper).

## RECOVERY (2026-11-05)

`worker.js` i `index.html` na main zostały uszkodzone podczas pusha dużych plików przez connector.

**Przywróć działającą wersję:**

```bash
git clone https://github.com/tomekfalek-cyber/SwingRAI-daytrader.git
cd SwingRAI-daytrader
git fetch origin
git checkout 1549087717372b82af9f27dee84f3328d9e027ce -- worker.js index.html
git add worker.js index.html
git commit -m "restore: worker.js + index.html from 1549087"
git push origin main
```

Albo force-restore całego main:
```bash
git push origin 1549087717372b82af9f27dee84f3328d9e027ce:main --force
```

Potem nałóż fix daytrading (btcInfo, scoring 1H/15m/5m, TP 2%/SL 1%, ATR 1.8x/1.0x, UI).

## Daytrade LONG (2026-11 fix)
- Long dozwolony przy lekkim bear / odbiciu (RSI, MACD, BB), nie tylko w silnym bull
- `stagedLong` bez progu +12pp ponad minScore
- Mniejsza kara bessa/reżim bear
- Kontekst 1H: trendD >= -1 przepuszcza long

## Crypto Edge Pack
- `crypto-edge.js`: filtr wejść (wolumen, momentum 1h, net R:R po opłatach Revolut X)
- Longi na odbiciu z potwierdzeniem; shorty nie idą pod impuls wzrostowy
- Domyślnie minScore 42, risk 1%
- To poprawia **jakość procesu**, nie gwarantuje zysku

## Edge monitor (czy bot ma przewagę?)

Worker mierzy własną skuteczność zamiast zakładać, że ją ma:

| Element | Co robi | Konfiguracja |
|---|---|---|
| **R-multiple** | Każda zamknięta transakcja zapisuje `rMult` (wynik w jednostkach początkowego ryzyka), `setupType`, `quality` | automatycznie |
| **Shadow trades** | Odrzucone sygnały (limit pozycji, bramki, „blisko sygnału”) są zapisywane z TP/SL i rozstrzygane po cenach. Pokazuje, czy bramka odrzuca zyski czy straty | automatycznie (`state.shadow`) |
| **Kill switch** | Średnia R z ostatnich 30 transakcji < −0,25 ⇒ pauza wejść na 24 h, potem liczenie od nowa | `killSwitch: true` (domyślnie), `false` wyłącza |
| **Bramka AI** | Porównuje forward korelację `finalProb` (AI) z R względem samego `score` (reguły). `monitor` tylko mierzy; `auto` wyłącza wpływ modeli, dopóki nie udowodnią przewagi (min. 60 transakcji) | `aiFilter: 'monitor'` (domyślnie) lub `'auto'` |
| **Raport** | `GET /edge-report` (sesja PIN; `?format=text`) oraz tygodniowy raport na Telegram | automatycznie |

### Odtwarzanie rynku przez prawdziwy worker

```
node tools/fetch-bybit.mjs --days 60 --out data      # pobierz świece 5m (lokalnie, wymaga internetu)
node tools/replay-worker.mjs --dir data --days 30    # replay przez worker.js + raport edge
node tools/replay-worker.mjs --demo --days 7         # dane syntetyczne (tylko sprawdzenie działania)
npm test                                             # testy workera i edge monitora
```

Wnioski o przewadze wymagają co najmniej ~100 transakcji na realnych danych z kilku okresów. Wyniki na danych syntetycznych nie świadczą o skuteczności strategii.
