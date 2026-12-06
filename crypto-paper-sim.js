/**
 * SwingRAI Paper Simulator (GitHub Pages)
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PAPER_SIM__) return;
  global.__CRYPTO_PAPER_SIM__ = true;

  var BASE = 'https://data-api.binance.vision/api/v3';
  var PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'];
  var TP = 0.012, SL = 0.008, FEE = 0.0016, MAX_HOLD = 16;

  function log(msg, c) {
    try { if (typeof global.log === 'function') global.log('[paper-sim] ' + msg, c || 'info'); } catch (e) {}
  }

  async function klines(sym, interval, limit) {
    var r = await fetch(BASE + '/klines?symbol=' + encodeURIComponent(sym) + '&interval=' + interval + '&limit=' + (limit || 200));
    if (!r.ok) throw new Error(sym + ' HTTP ' + r.status);
    return (await r.json()).map(function (k) {
      return { t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] };
    });
  }

  function sma(arr, n) {
    if (arr.length < n) return null;
    var s = 0; for (var i = arr.length - n; i < arr.length; i++) s += arr[i];
    return s / n;
  }

  function rsi(closes, n) {
    n = n || 14;
    if (closes.length < n + 1) return null;
    var g = 0, l = 0;
    for (var i = closes.length - n; i < closes.length; i++) {
      var d = closes[i] - closes[i - 1];
      if (d >= 0) g += d; else l -= d;
    }
    if (l === 0) return 100;
    return 100 - 100 / (1 + g / l);
  }

  function signalAt(bars, i) {
    if (i < 30) return null;
    var closes = bars.slice(0, i + 1).map(function (b) { return b.c; });
    var c = closes[closes.length - 1], s20 = sma(closes, 20), r = rsi(closes, 14);
    var mom3 = c / closes[closes.length - 4] - 1, mom8 = c / closes[closes.length - 9] - 1;
    if (!(s20 > 0) || r == null) return null;
    if (c > s20 && r < 68 && r > 40 && mom3 > 0.002 && mom8 > -0.01) return { side: 'LONG', why: 'SMA20+' };
    if (c < s20 && r > 32 && r < 55 && mom3 < -0.002 && mom8 < 0.005) return { side: 'SHORT', why: 'SMA20-' };
    return null;
  }

  function simulatePair(bars) {
    var trades = [], i = 30;
    while (i < bars.length - 2) {
      var sig = signalAt(bars, i);
      if (!sig) { i++; continue; }
      var entry = bars[i].c;
      var stop = sig.side === 'LONG' ? entry * (1 - SL) : entry * (1 + SL);
      var tgt = sig.side === 'LONG' ? entry * (1 + TP) : entry * (1 - TP);
      var exit = null, why = 'time', j = i + 1, end = Math.min(bars.length - 1, i + MAX_HOLD);
      for (; j <= end; j++) {
        var b = bars[j];
        if (sig.side === 'LONG') {
          if (b.l <= stop) { exit = stop; why = 'SL'; break; }
          if (b.h >= tgt) { exit = tgt; why = 'TP'; break; }
        } else {
          if (b.h >= stop) { exit = stop; why = 'SL'; break; }
          if (b.l <= tgt) { exit = tgt; why = 'TP'; break; }
        }
      }
      if (exit == null) { exit = bars[end].c; j = end; }
      var raw = sig.side === 'LONG' ? (exit - entry) / entry : (entry - exit) / entry;
      trades.push({ side: sig.side, rMult: (raw - FEE) / SL, why: why });
      i = j + 1;
    }
    return trades;
  }

  function summarize(all) {
    if (!all.length) return { n: 0, winrate: 0, avgR: 0, sumR: 0, profitFactor: 0, maxDD: 0, status: 'NO-GO', detail: 'brak transakcji' };
    var sumR = all.reduce(function (a, t) { return a + t.rMult; }, 0);
    var avgR = sumR / all.length;
    var wins = all.filter(function (t) { return t.rMult > 0; });
    var gp = wins.reduce(function (a, t) { return a + t.rMult; }, 0);
    var gl = Math.abs(all.filter(function (t) { return t.rMult < 0; }).reduce(function (a, t) { return a + t.rMult; }, 0));
    var pf = gl > 0 ? gp / gl : (gp > 0 ? 99 : 0);
    var eq = 0, peak = 0, maxDD = 0;
    all.forEach(function (t) { eq += t.rMult; if (eq > peak) peak = eq; if (peak - eq > maxDD) maxDD = peak - eq; });
    var winrate = wins.length / all.length * 100;
    var status = 'NO-GO', detail = 'słabe R';
    if (all.length < 25) { status = 'PAPER-ONLY'; detail = 'mało n=' + all.length; }
    else if (avgR > 0.05 && pf >= 1.15 && maxDD < 12) { status = 'GO-PAPER'; detail = 'OK paper — nie LIVE'; }
    else if (avgR > -0.05 && pf >= 0.95) { status = 'PAPER-ONLY'; detail = 'granica'; }
    else { status = 'NO-GO'; detail = 'nie łącz Revolut'; }
    return { n: all.length, winrate: +winrate.toFixed(1), avgR: +avgR.toFixed(3), sumR: +sumR.toFixed(2), profitFactor: +pf.toFixed(2), maxDD: +maxDD.toFixed(2), status: status, detail: detail };
  }

  async function run(opts) {
    var limit = (opts && opts.limit) || 200, all = [], perPair = {};
    for (var i = 0; i < PAIRS.length; i++) {
      var sym = PAIRS[i];
      try {
        var tr = simulatePair(await klines(sym, '15m', limit));
        perPair[sym] = tr;
        tr.forEach(function (t) { t.sym = sym; all.push(t); });
      } catch (e) { perPair[sym] = { error: String(e) }; }
    }
    var sum = summarize(all);
    sum.perPair = {};
    Object.keys(perPair).forEach(function (k) {
      var tr = perPair[k];
      if (tr.error) { sum.perPair[k] = tr; return; }
      var s = summarize(tr);
      sum.perPair[k] = { n: s.n, avgR: s.avgR, winrate: s.winrate };
    });
    sum.at = Date.now();
    try { localStorage.setItem('CRYPTO_PAPER_SIM', JSON.stringify({ sum: sum, at: sum.at })); } catch (e) {}
    paint(sum);
    return sum;
  }

  function paint(sum) {
    var el = document.getElementById('crypto-paper-sim-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-paper-sim-panel';
      el.style.cssText = 'position:fixed;bottom:120px;left:12px;z-index:9991;max-width:320px;padding:10px 12px;border-radius:10px;font-size:11px;line-height:1.4;background:rgba(10,14,22,.96);border:1px solid rgba(96,165,250,.45);color:#e2e8f0';
      document.body.appendChild(el);
    }
    var col = sum.status === 'GO-PAPER' ? '#86efac' : (sum.status === 'PAPER-ONLY' ? '#fde68a' : '#fca5a5');
    var pairs = sum.perPair ? Object.keys(sum.perPair).map(function (k) {
      var p = sum.perPair[k];
      return p.error ? k + ':err' : k.replace('USDT','') + ' n=' + p.n + ' R=' + p.avgR;
    }).join('<br>') : '';
    el.innerHTML = '<b style="color:#93c5fd">PAPER SIM 15m</b> · <span style="color:' + col + '"><b>' + sum.status + '</b></span><br>n=<b>' + sum.n + '</b> · WR <b>' + sum.winrate + '%</b> · avgR <b>' + sum.avgR + '</b> · PF <b>' + sum.profitFactor + '</b><br>sumR ' + sum.sumR + ' · maxDD ' + sum.maxDD + ' R<br><span style="color:#94a3b8">' + sum.detail + '</span><br><div style="margin-top:6px">' + pairs + '</div><button id="crypto-paper-sim-run" style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #3b82f6;background:#1e3a5f;color:#93c5fd;cursor:pointer">Przelicz</button>';
    var btn = document.getElementById('crypto-paper-sim-run');
    if (btn) btn.onclick = function () { run({ limit: 200 }); };
  }

  global.CRYPTO_PAPER_SIM = { run: run };
  function boot() { setTimeout(function () { run({ limit: 180 }).then(function (s) { log(s.status + ' avgR=' + s.avgR, 'ok'); }).catch(function () {}); }, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
