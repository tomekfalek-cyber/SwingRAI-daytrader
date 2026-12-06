/**
 * Precision Desk — żywy scoring setupów daytrade (GitHub Pages)
 * Nie gwarantuje zysku. Pokazuje jakość setupu 0–100 i rekomendację PAPER.
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PRECISION_DESK__) return;
  global.__CRYPTO_PRECISION_DESK__ = true;

  var BASE = 'https://data-api.binance.vision/api/v3';
  var PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'];

  function ema(closes, n) {
    var k = 2 / (n + 1), s = 0, i;
    for (i = 0; i < n; i++) s += closes[i];
    var e = s / n;
    for (i = n; i < closes.length; i++) e = closes[i] * k + e * (1 - k);
    return e;
  }
  function atr(bars, n) {
    n = n || 14;
    var trs = [], i;
    for (i = 1; i < bars.length; i++) {
      var h = bars[i].h, l = bars[i].l, pc = bars[i - 1].c;
      trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
    }
    var s = 0;
    for (i = trs.length - n; i < trs.length; i++) s += trs[i];
    return s / n;
  }
  function rsi(closes, n) {
    n = n || 14;
    var g = 0, l = 0, i;
    for (i = closes.length - n; i < closes.length; i++) {
      var d = closes[i] - closes[i - 1];
      if (d >= 0) g += d; else l -= d;
    }
    if (l === 0) return 100;
    return 100 - 100 / (1 + g / l);
  }
  function sma(a, n) {
    var s = 0, i;
    for (i = a.length - n; i < a.length; i++) s += a[i];
    return s / n;
  }

  async function kl(sym, interval, limit) {
    var r = await fetch(BASE + '/klines?symbol=' + sym + '&interval=' + interval + '&limit=' + limit);
    if (!r.ok) throw new Error(sym);
    return (await r.json()).map(function (k) {
      return { t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] };
    });
  }

  function scorePair(bars15, bars1h, btcCh24) {
    var c15 = bars15.map(function (b) { return b.c; });
    var c1h = bars1h.map(function (b) { return b.c; });
    var v15 = bars15.map(function (b) { return b.v; });
    var px = c15[c15.length - 1];
    var e9 = ema(c15, 9), e21 = ema(c15, 21), e20h = ema(c1h, 20);
    var a = atr(bars15, 14), r = rsi(c15, 14), vS = sma(v15, 20);
    var mom3 = px / c15[c15.length - 4] - 1;
    var mom1h = px / c1h[c1h.length - 4] - 1;
    var volR = v15[v15.length - 1] / (vS || 1);
    var atrPct = a / px;
    var score = 50;
    var side = 'WAIT';
    var reasons = [];

    var regUp = px > e20h * 1.001 && mom1h > 0;
    var regDn = px < e20h * 0.999 && mom1h < 0;

    if (btcCh24 > 3) reasons.push('BTC +' + btcCh24.toFixed(1) + '% 24h → bias LONG');

    var longPts = 0;
    if (regUp) { longPts += 18; reasons.push('1h up'); }
    if (px > e21) longPts += 12;
    if (r > 40 && r < 65) { longPts += 12; reasons.push('RSI mid'); }
    if (mom3 > 0 && mom3 < 0.015) longPts += 10;
    if (volR > 1.1) { longPts += 10; reasons.push('vol+'); }
    if (atrPct > 0.002 && atrPct < 0.02) longPts += 8;
    if ((px - e9) / px > -0.005 && (px - e9) / px < 0.004) { longPts += 10; reasons.push('near EMA9'); }
    if (btcCh24 > 2) longPts += 8;

    var shortPts = 0;
    if (regDn) shortPts += 18;
    if (px < e21) shortPts += 12;
    if (r < 55 && r > 35) shortPts += 10;
    if (mom3 < 0 && mom3 > -0.015) shortPts += 10;
    if (volR > 1.1) shortPts += 8;
    if (btcCh24 > 3) shortPts -= 25;
    if (btcCh24 > 5) shortPts -= 15;

    if (longPts >= shortPts && longPts >= 45) {
      side = 'LONG'; score = Math.min(95, 40 + longPts);
    } else if (shortPts > longPts && shortPts >= 50) {
      side = 'SHORT'; score = Math.min(95, 40 + shortPts);
    } else {
      side = 'WAIT';
      score = Math.max(longPts, shortPts) + 20;
      reasons.push('brak przewagi');
    }

    var tp = px + (side === 'LONG' ? 1.8 : side === 'SHORT' ? -1.8 : 0) * a;
    var sl = px + (side === 'LONG' ? -1.0 : side === 'SHORT' ? 1.0 : 0) * a;

    return {
      side: side, score: Math.round(score), px: px, rsi: +r.toFixed(1),
      atrPct: +(atrPct * 100).toFixed(3), volR: +volR.toFixed(2),
      tp: tp, sl: sl, reasons: reasons.slice(0, 4),
      reg: regUp ? 'up' : regDn ? 'down' : 'chop'
    };
  }

  async function scan() {
    var btcT = await (await fetch(BASE + '/ticker/24hr?symbol=BTCUSDT')).json();
    var btcCh24 = parseFloat(btcT.priceChangePercent) || 0;
    var rows = [];
    for (var i = 0; i < PAIRS.length; i++) {
      var sym = PAIRS[i];
      try {
        var b15 = await kl(sym, '15m', 80);
        var b1h = await kl(sym, '1h', 40);
        var sc = scorePair(b15, b1h, btcCh24);
        sc.sym = sym.replace('USDT', '');
        rows.push(sc);
      } catch (e) {
        rows.push({ sym: sym.replace('USDT', ''), side: 'ERR', score: 0, reasons: [String(e)] });
      }
    }
    rows.sort(function (a, b) { return b.score - a.score; });
    paint(rows, btcCh24);
    try {
      localStorage.setItem('CRYPTO_PRECISION', JSON.stringify({ rows: rows, btcCh24: btcCh24, at: Date.now() }));
    } catch (e) {}
    return { rows: rows, btcCh24: btcCh24 };
  }

  function paint(rows, btcCh24) {
    var el = document.getElementById('crypto-precision-desk');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-precision-desk';
      el.style.cssText = 'position:fixed;bottom:120px;right:12px;z-index:9991;width:300px;max-height:50vh;overflow:auto;padding:10px 12px;border-radius:10px;font-size:11px;line-height:1.35;background:rgba(10,14,22,.97);border:1px solid rgba(52,211,153,.4);color:#e2e8f0;box-shadow:0 4px 24px rgba(0,0,0,.5)';
      document.body.appendChild(el);
    }
    var html = '<b style="color:#6ee7b7">PRECISION DESK</b> · BTC 24h <b>' + (btcCh24 >= 0 ? '+' : '') + btcCh24.toFixed(1) + '%</b><br>';
    html += '<span style="color:#94a3b8;font-size:10px">Scoring setupu — nie auto-trade. Revolut: OFF</span><br>';
    rows.forEach(function (r) {
      var col = r.side === 'LONG' ? '#86efac' : r.side === 'SHORT' ? '#fca5a5' : '#94a3b8';
      html += '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #1e293b">';
      html += '<b>' + r.sym + '</b> <span style="color:' + col + '">' + r.side + '</span> · score <b>' + r.score + '</b>';
      if (r.px) html += '<br><span style="color:#cbd5e1">' + r.px.toPrecision(6) + ' · RSI ' + r.rsi + ' · volR ' + r.volR + ' · ' + r.reg + '</span>';
      if (r.side === 'LONG' || r.side === 'SHORT') {
        html += '<br><span style="color:#64748b">SL ' + (r.sl && r.sl.toPrecision(6)) + ' · TP ' + (r.tp && r.tp.toPrecision(6)) + '</span>';
      }
      if (r.reasons && r.reasons.length) html += '<br><span style="color:#64748b">' + r.reasons.join(' · ') + '</span>';
      html += '</div>';
    });
    html += '<button id="crypto-precision-refresh" style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #34d399;background:#064e3b;color:#6ee7b7;cursor:pointer;font-size:11px">Odśwież scoring</button>';
    el.innerHTML = html;
    var btn = document.getElementById('crypto-precision-refresh');
    if (btn) btn.onclick = function () { scan(); };
  }

  global.CRYPTO_PRECISION = { scan: scan };

  function boot() {
    setTimeout(function () { scan().catch(function () {}); }, 1800);
    setInterval(function () { scan().catch(function () {}); }, 120000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
