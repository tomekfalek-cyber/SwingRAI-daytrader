(function (global) {
  'use strict';
  if (global.__CRYPTO_WEEKLY__) return;
  global.__CRYPTO_WEEKLY__ = true;
  function weekKey(ts) {
    var d = new Date(ts || Date.now());
    var onejan = new Date(d.getFullYear(), 0, 1);
    var w = Math.ceil((((d - onejan) / 864e5) + onejan.getDay() + 1) / 7);
    return d.getFullYear() + '-W' + w;
  }
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-weekly-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-weekly-panel';
      el.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid #1e3a5f;background:#0c1929;color:#93c5fd;font-size:12px';
      host.insertBefore(el, host.firstChild);
    }
    var trades = [];
    try {
      var ST = global.state || global.ST;
      trades = (ST && ST.trades) || [];
    } catch (e) {}
    var wk = weekKey();
    var tr = trades.filter(function (t) { return weekKey(t.ts || t.exitTs || Date.now()) === wk; });
    var n = tr.length;
    var sum = tr.reduce(function (s, t) { return s + (t.rMult != null ? t.rMult : 0); }, 0);
    var longs = tr.filter(function (t) { return t.side === 'LONG'; }).length;
    var shorts = tr.filter(function (t) { return t.side === 'SHORT'; }).length;
    el.textContent = 'TYDZIEN ' + wk + ' · n=' + n + ' · LONG ' + longs + ' / SHORT ' + shorts + ' · suma R ' + sum.toFixed(2) +
      ' · validate: npm run validate:demo · PASS zanim wiekszy size';
  }
  function boot() { panel(); setInterval(panel, 12000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 2400); });
  else setTimeout(boot, 2400);
})(typeof window !== 'undefined' ? window : globalThis);
