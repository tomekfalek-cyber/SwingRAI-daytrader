/**
 * Precision Desk — żywy scoring setupów daytrade (GitHub Pages)
 * Nie gwarantuje zysku. Pokazuje jakość setupu 0–100 i rekomendację PAPER.
 * UI: LEWA strona, zwijany — nie zasłania prawego panelu.
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PRECISION_DESK_V3__) return;
  global.__CRYPTO_PRECISION_DESK_V3__ = true;
  global.__CRYPTO_PRECISION_DESK__ = true;

  var BASE = 'https://data-api.binance.vision/api/v3';
  var PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'];
  var LS_COLLAPSE = 'crypto_precision_desk_collapsed';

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
    if (btcCh24 < -3) reasons.push('BTC ' + btcCh24.toFixed(1) + '% 24h → ostrożnie');

    if (regUp && px > e9 && e9 > e21 && mom3 > -0.004 && volR >= 0.85 && r < 68) {
      side = 'LONG';
      score += 18;
      if (r < 45) score += 8;
      if (volR >= 1.2) score += 6;
      reasons.push('kontynuacja 15m nad EMA9/21');
    } else if (regDn && px < e9 && e9 < e21 && mom3 < 0.004 && volR >= 0.85 && r > 32 && btcCh24 < 3) {
      side = 'SHORT';
      score += 12;
      reasons.push('kontynuacja w dół 15m');
    } else {
      score -= 8;
      reasons.push('brak czystego setupu');
    }

    if (atrPct < 0.003) { score -= 12; reasons.push('niska vol'); }
    if (atrPct > 0.025) { score -= 6; reasons.push('bardzo wysoka vol'); }

    score = Math.max(0, Math.min(100, Math.round(score)));
    var sl = side === 'LONG' ? px - 1.2 * a : (side === 'SHORT' ? px + 1.2 * a : null);
    var tp = side === 'LONG' ? px + 2.0 * a : (side === 'SHORT' ? px - 2.0 * a : null);

    return {
      px: px, rsi: r.toFixed(1), volR: volR.toFixed(2),
      reg: regUp ? 'UP' : (regDn ? 'DN' : 'RANGE'),
      side: side, score: score, reasons: reasons, sl: sl, tp: tp
    };
  }

  async function scan() {
    var rows = [];
    var btcCh24 = 0;
    try {
      var btc = await kl('BTCUSDT', '1h', 30);
      if (btc.length >= 25) {
        btcCh24 = (btc[btc.length - 1].c / btc[btc.length - 25].c - 1) * 100;
      }
    } catch (e0) {}

    for (var i = 0; i < PAIRS.length; i++) {
      var sym = PAIRS[i];
      try {
        var b15 = await kl(sym, '15m', 60);
        var b1h = await kl(sym, '1h', 40);
        var sc = scorePair(b15, b1h, btcCh24);
        sc.sym = sym.replace('USDT', '');
        rows.push(sc);
      } catch (e) {
        rows.push({ sym: sym.replace('USDT', ''), side: 'WAIT', score: 0, reasons: ['brak danych'], px: 0 });
      }
    }
    try {
      localStorage.setItem('crypto_precision_last', JSON.stringify({ rows: rows, btcCh24: btcCh24, at: Date.now() }));
    } catch (e) {}
    paint(rows, btcCh24);
    return { rows: rows, btcCh24: btcCh24 };
  }

  function isCollapsed() {
    try { return localStorage.getItem(LS_COLLAPSE) === '1'; } catch (e) { return false; }
  }
  function setCollapsed(v) {
    try { localStorage.setItem(LS_COLLAPSE, v ? '1' : '0'); } catch (e) {}
  }

  function ensureEl() {
    var el = document.getElementById('crypto-precision-desk');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'crypto-precision-desk';
    // LEWA strona, nad paper-sim — NIE prawa (nie zasłania panelu)
    el.style.cssText = [
      'position:fixed',
      'left:12px',
      'bottom:12px',
      'z-index:9980',
      'width:min(280px,calc(100vw - 24px))',
      'max-height:42vh',
      'overflow:auto',
      'padding:8px 10px',
      'border-radius:10px',
      'font-size:11px',
      'line-height:1.35',
      'background:rgba(10,14,22,.96)',
      'border:1px solid rgba(52,211,153,.35)',
      'color:#e2e8f0',
      'box-shadow:0 4px 20px rgba(0,0,0,.4)',
      'pointer-events:auto'
    ].join(';');
    document.body.appendChild(el);
    return el;
  }

  function paint(rows, btcCh24) {
    var el = ensureEl();
    var collapsed = isCollapsed();

    if (collapsed) {
      el.style.maxHeight = 'none';
      el.style.width = 'auto';
      el.style.right = 'auto';
      el.style.left = '12px';
      el.style.bottom = '12px';
      var best = rows && rows.length ? rows.slice().sort(function (a, b) { return b.score - a.score; })[0] : null;
      el.innerHTML = '<button id="crypto-precision-toggle" style="all:unset;cursor:pointer;color:#6ee7b7;font-weight:700;font-size:11px">' +
        'PRECISION DESK ▸' +
        (best ? ' · ' + best.sym + ' ' + best.score : '') +
        '</button>';
      var tg = document.getElementById('crypto-precision-toggle');
      if (tg) tg.onclick = function () { setCollapsed(false); paint(rows, btcCh24); };
      return;
    }

    el.style.width = 'min(280px,calc(100vw - 24px))';
    el.style.maxHeight = '42vh';
    el.style.left = '12px';
    el.style.right = 'auto';
    el.style.bottom = '12px';

    var html = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">' +
      '<b style="color:#6ee7b7">PRECISION DESK</b>' +
      '<span style="color:#94a3b8;font-size:10px">BTC 24h <b style="color:#e2e8f0">' + (btcCh24 >= 0 ? '+' : '') + btcCh24.toFixed(1) + '%</b></span>' +
      '<button id="crypto-precision-toggle" title="Zwiń" style="margin-left:auto;all:unset;cursor:pointer;color:#94a3b8;font-size:14px;padding:0 4px">▾</button>' +
      '</div>';
    html += '<span style="color:#94a3b8;font-size:10px">Scoring setupu — nie auto-trade. Lewy dolny róg (nie zasłania prawej).</span><br>';
    (rows || []).forEach(function (r) {
      var col = r.side === 'LONG' ? '#86efac' : r.side === 'SHORT' ? '#fca5a5' : '#94a3b8';
      html += '<div style="margin-top:8px;padding-top:6px;border-top:1px solid #1e293b">';
      html += '<b>' + r.sym + '</b> <span style="color:' + col + '">' + r.side + '</span> · score <b>' + r.score + '</b>';
      if (r.px) html += '<br><span style="color:#cbd5e1">' + Number(r.px).toPrecision(6) + ' · RSI ' + r.rsi + ' · volR ' + r.volR + ' · ' + r.reg + '</span>';
      if (r.side === 'LONG' || r.side === 'SHORT') {
        html += '<br><span style="color:#64748b">SL ' + (r.sl && Number(r.sl).toPrecision(6)) + ' · TP ' + (r.tp && Number(r.tp).toPrecision(6)) + '</span>';
      }
      if (r.reasons && r.reasons.length) html += '<br><span style="color:#64748b">' + r.reasons.join(' · ') + '</span>';
      html += '</div>';
    });
    html += '<button id="crypto-precision-refresh" style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #34d399;background:#064e3b;color:#6ee7b7;cursor:pointer;font-size:11px">Odśwież scoring</button>';
    el.innerHTML = html;

    var btn = document.getElementById('crypto-precision-refresh');
    if (btn) btn.onclick = function () { scan(); };
    var tg2 = document.getElementById('crypto-precision-toggle');
    if (tg2) tg2.onclick = function () { setCollapsed(true); paint(rows, btcCh24); };
  }

  global.CRYPTO_PRECISION = { scan: scan };

  function boot() {
    // Start zwinięty, żeby nie zasłaniać UI
    if (localStorage.getItem(LS_COLLAPSE) === null) setCollapsed(true);
    setTimeout(function () { scan().catch(function () {}); }, 1800);
    setInterval(function () { scan().catch(function () {}); }, 120000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
