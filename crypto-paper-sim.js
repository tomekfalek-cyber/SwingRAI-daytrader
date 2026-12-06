/**
 * SwingRAI Paper Simulator (GitHub Pages, bez Workera / Revolut)
 * - świece 15m Binance Vision
 * - reguły daytrade (SMA20, RSI, momentum)
 * - TP 1.2% / SL 0.8% / fee / max hold 4h
 * - status GO-PAPER / PAPER-ONLY / NO-GO
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PAPER_SIM__) return;
  global.__CRYPTO_PAPER_SIM__ = true;

  var BASE = 'https://data-api.binance.vision/api/v3';
  var PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'];
  var TP = 0.012;
  var SL = 0.008;
  var FEE = 0.0016;
  var MAX_HOLD = 16;

  function log(msg, c) {
    try { if (typeof global.log === 'function') global.log('[paper-sim] ' + msg, c || 'info'); } catch (e) {}
  }

  async function klines(sym, interval, limit) {
    var u = BASE + '/klines?symbol=' + encodeURIComponent(sym) +
      '&interval=' + interval + '&limit=' + (limit || 200);
    var r = await fetch(u);
    if (!r.ok) throw new Error(sym + ' HTTP ' + r.status);
    var j = await r.json();
    return j.map(function (k) {
      return { t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] };
    });
  }

  function sma(arr, n) {
    if (arr.length < n) return null;
    var s = 0;
    for (var i = arr.length - n; i < arr.length; i++) s += arr[i];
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
    var rs = g / l;
    return 100 - 100 / (1 + rs);
  }

  function signalAt(bars, i) {
    if (i < 30) return null;
    var slice = bars.slice(0, i + 1);
    var closes = slice.map(function (b) { return b.c; });
    var c = closes[closes.length - 1];
    var s20 = sma(closes, 20);
    var r = rsi(closes, 14);
    var mom3 = (c / closes[closes.length - 4] - 1);
    var mom8 = (c / closes[closes.length - 9] - 1);
    if (!(s20 > 0) || r == null) return null;
    if (c > s20 && r < 68 && r > 40 && mom3 > 0.002 && mom8 > -0.01) {
      return { side: 'LONG', why: 'SMA20+ mom+ RSI' + r.toFixed(0) };
    }
    if (c < s20 && r > 32 && r < 55 && mom3 < -0.002 && mom8 < 0.005) {
      return { side: 'SHORT', why: 'SMA20- mom- RSI' + r.toFixed(0) };
    }
    return null;
  }

  function simulatePair(bars) {
    var trades = [];
    var i = 30;
    while (i < bars.length - 2) {
      var sig = signalAt(bars, i);
      if (!sig) { i++; continue; }
      var entry = bars[i].c;
      var stop = sig.side === 'LONG' ? entry * (1 - SL) : entry * (1 + SL);
      var tgt = sig.side === 'LONG' ? entry * (1 + TP) : entry * (1 - TP);
      var exit = null, why = 'time';
      var j = i + 1;
      var end = Math.min(bars.length - 1, i + MAX_HOLD);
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
      if (exit == null) { exit = bars[end].c; why = 'time'; j = end; }
      var raw = sig.side === 'LONG' ? (exit - entry) / entry : (entry - exit) / entry;
      var net = raw - FEE;
      var rMult = net / SL;
      trades.push({ side: sig.side, entry: entry, exit: exit, why: why, netPct: net * 100, rMult: rMult, bars: j - i, setup: sig.why });
      i = j + 1;
    }
    return trades;
  }

  function summarize(all) {
    if (!all.length) {
      return { n: 0, winrate: 0, avgR: 0, sumR: 0, profitFactor: 0, maxDD: 0, status: 'NO-GO', detail: 'brak transakcji' };
    }
    var wins = all.filter(function (t) { return t.rMult > 0; });
    var sumR = all.reduce(function (a, t) { return a + t.rMult; }, 0);
    var avgR = sumR / all.length;
    var gp = all.filter(function (t) { return t.rMult > 0; }).reduce(function (a, t) { return a + t.rMult; }, 0);
    var gl = Math.abs(all.filter(function (t) { return t.rMult < 0; }).reduce(function (a, t) { return a + t.rMult; }, 0));
    var pf = gl > 0 ? gp / gl : (gp > 0 ? 99 : 0);
    var eq = 0, peak = 0, maxDD = 0;
    all.forEach(function (t) {
      eq += t.rMult;
      if (eq > peak) peak = eq;
      var dd = peak - eq;
      if (dd > maxDD) maxDD = dd;
    });
    var winrate = wins.length / all.length * 100;
    var status = 'NO-GO', detail = '';
    if (all.length < 25) {
      status = 'PAPER-ONLY';
      detail = 'mało transakcji (' + all.length + ') — zbieraj dalej';
    } else if (avgR > 0.05 && pf >= 1.15 && maxDD < 12) {
      status = 'GO-PAPER';
      detail = 'avgR>0 i PF>=1.15 na 15m — nadal nie LIVE bez Workera + forward';
    } else if (avgR > -0.05 && pf >= 0.95) {
      status = 'PAPER-ONLY';
      detail = 'na granicy — nie zwiększaj ryzyka';
    } else {
      status = 'NO-GO';
      detail = 'ujemne/słabe R lub duży DD — nie łącz Revolut';
    }
    return {
      n: all.length,
      winrate: +winrate.toFixed(1),
      avgR: +avgR.toFixed(3),
      sumR: +sumR.toFixed(2),
      profitFactor: +pf.toFixed(2),
      maxDD: +maxDD.toFixed(2),
      status: status,
      detail: detail
    };
  }

  async function run(opts) {
    opts = opts || {};
    var limit = opts.limit || 200;
    var all = [];
    var perPair = {};
    for (var i = 0; i < PAIRS.length; i++) {
      var sym = PAIRS[i];
      try {
        var bars = await klines(sym, '15m', limit);
        var tr = simulatePair(bars);
        perPair[sym] = tr;
        tr.forEach(function (t) { t.sym = sym; all.push(t); });
      } catch (e) {
        perPair[sym] = { error: String(e) };
      }
    }
    var sum = summarize(all);
    sum.perPair = {};
    Object.keys(perPair).forEach(function (k) {
      var tr = perPair[k];
      if (tr.error) { sum.perPair[k] = tr; return; }
      var s = summarize(tr);
      sum.perPair[k] = { n: s.n, avgR: s.avgR, winrate: s.winrate };
    });
    sum.params = { TP: TP, SL: SL, FEE: FEE, MAX_HOLD_BARS: MAX_HOLD, tf: '15m' };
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
      el.style.cssText = 'position:fixed;bottom:120px;left:12px;z-index:9991;max-width:320px;padding:10px 12px;border-radius:10px;font-size:11px;line-height:1.4;background:rgba(10,14,22,.96);border:1px solid rgba(96,165,250,.45);color:#e2e8f0;box-shadow:0 4px 24px rgba(0,0,0,.45)';
      document.body.appendChild(el);
    }
    var col = sum.status === 'GO-PAPER' ? '#86efac' : (sum.status === 'PAPER-ONLY' ? '#fde68a' : '#fca5a5');
    var pairs = sum.perPair ? Object.keys(sum.perPair).map(function (k) {
      var p = sum.perPair[k];
      if (p.error) return k + ': err';
      return k.replace('USDT', '') + ' n=' + p.n + ' R=' + p.avgR;
    }).join('<br>') : '';
    el.innerHTML =
      '<b style="color:#93c5fd">PAPER SIM 15m</b> · <span style="color:' + col + '"><b>' + sum.status + '</b></span><br>' +
      'n=<b>' + sum.n + '</b> · WR <b>' + sum.winrate + '%</b> · avgR <b>' + sum.avgR + '</b> · PF <b>' + sum.profitFactor + '</b><br>' +
      'sumR ' + sum.sumR + ' · maxDD ' + sum.maxDD + ' R<br>' +
      '<span style="color:#94a3b8">' + (sum.detail || '') + '</span><br>' +
      '<span style="color:#64748b;font-size:10px">TP ' + (TP * 100) + '% / SL ' + (SL * 100) + '% · fee ' + (FEE * 100).toFixed(2) + '% · max hold 4h</span><br>' +
      '<div style="margin-top:6px;color:#cbd5e1">' + pairs + '</div>' +
      '<button id="crypto-paper-sim-run" style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #3b82f6;background:#1e3a5f;color:#93c5fd;cursor:pointer;font-size:11px">Przelicz ponownie</button>';
    var btn = document.getElementById('crypto-paper-sim-run');
    if (btn) btn.onclick = function () { run({ limit: 200 }).then(function () { log('przeliczono', 'ok'); }); };
  }

  global.CRYPTO_PAPER_SIM = { run: run, summarize: summarize };

  function boot() {
    setTimeout(function () {
      run({ limit: 180 }).then(function (s) {
        log(s.status + ' n=' + s.n + ' avgR=' + s.avgR, s.status === 'NO-GO' ? 'warn' : 'ok');
      }).catch(function (e) { log(String(e), 'warn'); });
    }, 1500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
