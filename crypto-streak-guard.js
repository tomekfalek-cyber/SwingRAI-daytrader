(function (global) {
  'use strict';
  if (global.__CRYPTO_STREAK__) return;
  global.__CRYPTO_STREAK__ = true;
  var KEY = 'CRYPTO_STREAK_PAUSE_UNTIL';
  function midnightPlus() { var d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); }
  function isPaused() { try { return (+localStorage.getItem(KEY) || 0) > Date.now(); } catch (e) { return false; } }
  function setPause(why) {
    try { localStorage.setItem(KEY, String(midnightPlus())); } catch (e) {}
    if (global.log) global.log('STREAK PAUSE crypto: ' + why, 'warn');
  }
  function check() {
    try {
      var ST = global.state || global.ST || {};
      var trades = ST.trades || [];
      var streak = 0, sumR = 0;
      for (var i = trades.length - 1; i >= 0 && i >= trades.length - 10; i--) {
        var r = trades[i].rMult != null ? trades[i].rMult : trades[i].pnlPct;
        if (r == null) continue;
        if (r <= 0) { streak++; sumR += r; } else break;
      }
      if (streak >= 3 || sumR <= -3) setPause('serie ' + streak);
    } catch (e) {}
  }
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-streak-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-streak-panel';
      el.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid #44403c;background:#1c1917;color:#e7e5e4;font-size:11px';
      host.appendChild(el);
    }
    el.textContent = isPaused() ? 'SERIA STRAT: PAUZA do polnocy' : 'SERIA STRAT: 3 straty lub -3R (OFF)';
  }
  global.CRYPTO_STREAK_BLOCKED = function () { return isPaused(); };
  function boot() { check(); panel(); setInterval(function () { check(); panel(); }, 8000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 3200); });
  else setTimeout(boot, 3200);
})(typeof window !== 'undefined' ? window : globalThis);
