(function (global) {
  'use strict';
  if (global.__CRYPTO_LS__) return;
  global.__CRYPTO_LS__ = true;
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-ls-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-ls-panel';
      el.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid #3f3f46;background:#18181b;color:#d4d4d8;font-size:11px';
      host.appendChild(el);
    }
    var trades = [];
    try { var ST = global.state || global.ST; trades = (ST && ST.trades) || []; } catch (e) {}
    var L = trades.filter(function (t) { return t.side === 'LONG'; }).length;
    var S = trades.filter(function (t) { return t.side === 'SHORT'; }).length;
    var n = L + S;
    el.textContent = 'LONG/SHORT: L=' + L + ' (' + (n ? (100 * L / n).toFixed(0) : 0) + '%) · S=' + S + ' (' + (n ? (100 * S / n).toFixed(0) : 0) + '%) · SHORT na spocie = PAPER';
  }
  global.CRYPTO_SHORT_IS_PAPER = true;
  function boot() { panel(); setInterval(panel, 10000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 3600); });
  else setTimeout(boot, 3600);
})(typeof window !== 'undefined' ? window : globalThis);
