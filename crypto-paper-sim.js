/**
 * SwingRAI Paper Sim v2 — ATR TP/SL, regime 4h, vol, BTC filter
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_PAPER_SIM_V2__) return;
  global.__CRYPTO_PAPER_SIM_V2__ = true;
  global.__CRYPTO_PAPER_SIM__ = true;
  var BASE = 'https://data-api.binance.vision/api/v3';
  var PAIRS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'];
  var FEE = 0.0016, MAX_HOLD = 12, COOLDOWN = 4, ATR_TP = 1.6, ATR_SL = 1.0;
  function log(msg, c) { try { if (typeof global.log === 'function') global.log('[paper-sim] ' + msg, c || 'info'); } catch (e) {} }
  async function klines(sym, interval, limit) {
    var r = await fetch(BASE + '/klines?symbol=' + encodeURIComponent(sym) + '&interval=' + interval + '&limit=' + (limit || 300));
    if (!r.ok) throw new Error(sym + ' HTTP ' + r.status);
    return (await r.json()).map(function (k) { return { t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; });
  }
  function ema(closes, n) {
    var k = 2 / (n + 1), s = 0, i; for (i = 0; i < n; i++) s += closes[i]; var e = s / n;
    for (i = n; i < closes.length; i++) e = closes[i] * k + e * (1 - k); return e;
  }
  function atr(bars, n) {
    n = n || 14; var trs = [], i;
    for (i = 1; i < bars.length; i++) { var h = bars[i].h, l = bars[i].l, pc = bars[i - 1].c; trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc))); }
    var s = 0; for (i = trs.length - n; i < trs.length; i++) s += trs[i]; return s / n;
  }
  function sma(arr, n) { var s = 0, i; for (i = arr.length - n; i < arr.length; i++) s += arr[i]; return s / n; }
  function regime4h(bars4h) {
    if (!bars4h || bars4h.length < 30) return 'chop';
    var closes = bars4h.map(function (b) { return b.c; });
    var e20 = ema(closes, 20), c = closes[closes.length - 1], prev = closes[closes.length - 6];
    if (!(e20 > 0)) return 'chop';
    var slope = (c - prev) / prev;
    if (c > e20 * 1.002 && slope > 0.003) return 'up';
    if (c < e20 * 0.998 && slope < -0.003) return 'down';
    return 'chop';
  }
  function signalAt(bars15, i, reg, btcReg) {
    if (i < 40) return null;
    var slice = bars15.slice(0, i + 1);
    var closes = slice.map(function (b) { return b.c; }), vols = slice.map(function (b) { return b.v; });
    var c = closes[closes.length - 1], e9 = ema(closes, 9), e21 = ema(closes, 21), a = atr(slice, 14), vSma = sma(vols, 20);
    if (!(e9 > 0) || !(e21 > 0) || !(a > 0) || !(vSma > 0)) return null;
    var volOk = vols[vols.length - 1] > vSma * 1.15, atrPct = a / c;
    if (atrPct < 0.0015 || atrPct > 0.025) return null;
    var distE9 = (c - e9) / c, mom1 = c / closes[closes.length - 2] - 1, mom3 = c / closes[closes.length - 4] - 1;
    if (btcReg === 'down' && reg !== 'down') return null;
    if (btcReg === 'up' && reg === 'down') return null;
    if ((reg === 'up' || reg === 'chop') && btcReg !== 'down') {
      if (c > e21 && distE9 > -0.006 && distE9 < 0.003 && mom1 > 0 && mom3 > -0.004 && volOk) return { side: 'LONG', atr: a, why: 'PB-EMA9 vol+' };
    }
    if (reg === 'down' && btcReg !== 'up') {
      if (c < e21 && distE9 < 0.006 && distE9 > -0.003 && mom1 < 0 && mom3 < 0.004 && volOk) return { side: 'SHORT', atr: a, why: 'PB-EMA9 short' };
    }
    return null;
  }
  function simulatePair(bars15, bars4h, btcReg) {
    var reg = regime4h(bars4h), trades = [], i = 40;
    while (i < bars15.length - 2) {
      var sig = signalAt(bars15, i, reg, btcReg);
      if (!sig) { i++; continue; }
      var entry = bars15[i].c, a = sig.atr;
      var stop = sig.side === 'LONG' ? entry - ATR_SL * a : entry + ATR_SL * a;
      var tgt = sig.side === 'LONG' ? entry + ATR_TP * a : entry - ATR_TP * a;
      var risk = Math.abs(entry - stop); if (!(risk > 0)) { i++; continue; }
      var exit = null, why = 'time', j = i + 1, end = Math.min(bars15.length - 1, i + MAX_HOLD);
      for (; j <= end; j++) {
        var b = bars15[j];
        if (sig.side === 'LONG') { if (b.l <= stop) { exit = stop; why = 'SL'; break; } if (b.h >= tgt) { exit = tgt; why = 'TP'; break; } }
        else { if (b.h >= stop) { exit = stop; why = 'SL'; break; } if (b.l <= tgt) { exit = tgt; why = 'TP'; break; } }
      }
      if (exit == null) { exit = bars15[end].c; j = end; why = 'time'; }
      var raw = sig.side === 'LONG' ? (exit - entry) / entry : (entry - exit) / entry;
      trades.push({ side: sig.side, rMult: ((raw - FEE) * entry) / risk, why: why, reg: reg });
      i = j + 1 + COOLDOWN;
    }
    return { trades: trades, reg: reg };
  }
  function summarize(all) {
    if (!all.length) return { n: 0, winrate: 0, avgR: 0, sumR: 0, profitFactor: 0, maxDD: 0, status: 'NO-GO', detail: 'brak transakcji' };
    var wins = all.filter(function (t) { return t.rMult > 0; });
    var sumR = all.reduce(function (a, t) { return a + t.rMult; }, 0);
    var avgR = sumR / all.length;
    var gp = wins.reduce(function (a, t) { return a + t.rMult; }, 0);
    var gl = Math.abs(all.filter(function (t) { return t.rMult < 0; }).reduce(function (a, t) { return a + t.rMult; }, 0));
    var pf = gl > 0 ? gp / gl : (gp > 0 ? 99 : 0);
    var eq = 0, peak = 0, maxDD = 0;
    all.forEach(function (t) { eq += t.rMult; if (eq > peak) peak = eq; if (peak - eq > maxDD) maxDD = peak - eq; });
    var winrate = wins.length / all.length * 100, status, detail;
    if (all.length < 12) { status = 'PAPER-ONLY'; detail = 'mało n=' + all.length; }
    else if (avgR > 0.08 && pf >= 1.2 && maxDD < 10) { status = 'GO-PAPER'; detail = 'OK paper — NIE Revolut LIVE'; }
    else if (avgR > 0 && pf >= 1.05) { status = 'PAPER-ONLY'; detail = 'lekko dodatnie'; }
    else if (avgR > -0.08 && pf >= 0.9) { status = 'PAPER-ONLY'; detail = 'granica'; }
    else { status = 'NO-GO'; detail = 'słabe R — nie łącz Revolut'; }
    return { n: all.length, winrate: +winrate.toFixed(1), avgR: +avgR.toFixed(3), sumR: +sumR.toFixed(2), profitFactor: +pf.toFixed(2), maxDD: +maxDD.toFixed(2), status: status, detail: detail };
  }
  async function run(opts) {
    opts = opts || {}; var limit15 = opts.limit || 300, all = [], perPair = {}, meta = {};
    var btc4h = await klines('BTCUSDT', '4h', 80), btcReg = regime4h(btc4h); meta.btcRegime = btcReg;
    for (var i = 0; i < PAIRS.length; i++) {
      var sym = PAIRS[i];
      try {
        var b15 = await klines(sym, '15m', limit15);
        var b4 = sym === 'BTCUSDT' ? btc4h : await klines(sym, '4h', 80);
        var res = simulatePair(b15, b4, btcReg);
        perPair[sym] = res.trades; meta[sym + '_reg'] = res.reg;
        res.trades.forEach(function (t) { t.sym = sym; all.push(t); });
      } catch (e) { perPair[sym] = { error: String(e) }; }
    }
    var sum = summarize(all); sum.perPair = {};
    Object.keys(perPair).forEach(function (k) {
      var tr = perPair[k]; if (tr.error) { sum.perPair[k] = tr; return; }
      var s = summarize(tr); sum.perPair[k] = { n: s.n, avgR: s.avgR, winrate: s.winrate };
    });
    sum.meta = meta; sum.version = 2; sum.at = Date.now();
    try { localStorage.setItem('CRYPTO_PAPER_SIM', JSON.stringify({ sum: sum, at: sum.at })); } catch (e) {}
    paint(sum); return sum;
  }
  function paint(sum) {
    var el = document.getElementById('crypto-paper-sim-panel');
    if (!el) {
      el = document.createElement('div'); el.id = 'crypto-paper-sim-panel';
      el.style.cssText = 'position:fixed;bottom:120px;left:12px;z-index:9991;max-width:340px;padding:10px 12px;border-radius:10px;font-size:11px;line-height:1.4;background:rgba(10,14,22,.96);border:1px solid rgba(96,165,250,.45);color:#e2e8f0';
      document.body.appendChild(el);
    }
    var col = sum.status === 'GO-PAPER' ? '#86efac' : (sum.status === 'PAPER-ONLY' ? '#fde68a' : '#fca5a5');
    var pairs = sum.perPair ? Object.keys(sum.perPair).map(function (k) {
      var p = sum.perPair[k]; return p.error ? k + ':err' : k.replace('USDT', '') + ' n=' + p.n + ' R=' + p.avgR;
    }).join('<br>') : '';
    var reg = (sum.meta && sum.meta.btcRegime) || '?';
    el.innerHTML = '<b style="color:#93c5fd">PAPER SIM v2</b> · <span style="color:' + col + '"><b>' + sum.status + '</b></span><br>BTC 4h: <b>' + reg + '</b> · ATR ' + ATR_TP + '/' + ATR_SL + '<br>n=<b>' + sum.n + '</b> · WR <b>' + sum.winrate + '%</b> · avgR <b>' + sum.avgR + '</b> · PF <b>' + sum.profitFactor + '</b><br>sumR ' + sum.sumR + ' · maxDD ' + sum.maxDD + '<br><span style="color:#94a3b8">' + (sum.detail || '') + '</span><br><div style="margin-top:6px">' + pairs + '</div><button id="crypto-paper-sim-run" style="margin-top:8px;padding:5px 10px;border-radius:6px;border:1px solid #3b82f6;background:#1e3a5f;color:#93c5fd;cursor:pointer">Przelicz v2</button>';
    var btn = document.getElementById('crypto-paper-sim-run');
    if (btn) btn.onclick = function () { run({ limit: 300 }); };
  }
  global.CRYPTO_PAPER_SIM = { run: run, version: 2 };
  function boot() {
    setTimeout(function () {
      run({ limit: 300 }).then(function (s) { log('v2 ' + s.status + ' avgR=' + s.avgR, s.status === 'NO-GO' ? 'warn' : 'ok'); }).catch(function (e) { log(String(e), 'warn'); });
    }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
