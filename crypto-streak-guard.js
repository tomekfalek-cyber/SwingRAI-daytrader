(function (global) {
  'use strict';
  if (global.__CRYPTO_STREAK__) return;
  global.__CRYPTO_STREAK__ = true;
  var KEY = 'CRYPTO_STREAK_PAUSE_UNTIL';
  function paused() {
    try {
      var t = +localStorage.getItem(KEY) || 0;
      return Date.now() < t;
    } catch (e) { return false; }
  }
  function onClose(trade) {
    try {
      if (!trade || !(trade.pnl < 0)) return;
      var n = +localStorage.getItem('CRYPTO_LOSS_STREAK') || 0;
      n += 1;
      localStorage.setItem('CRYPTO_LOSS_STREAK', String(n));
      if (n >= 3) {
        localStorage.setItem(KEY, String(Date.now() + 30 * 60000));
        localStorage.setItem('CRYPTO_LOSS_STREAK', '0');
        if (global.addLog) global.addLog('STREAK: 3 straty — pauza 30 min (daytrade)', 'warn');
      }
    } catch (e) {}
  }
  function onWin() {
    try { localStorage.setItem('CRYPTO_LOSS_STREAK', '0'); } catch (e) {}
  }
  // Patch close if available
  function patch() {
    if (typeof global.closeTrade !== 'function' || global.closeTrade.__streak) return;
    var prev = global.closeTrade;
    global.closeTrade = function () {
      var r = prev.apply(this, arguments);
      try {
        var t = arguments[0];
        if (t && t.pnl < 0) onClose(t); else onWin();
      } catch (e) {}
      return r;
    };
    global.closeTrade.__streak = true;
  }
  global.CRYPTO_STREAK = { paused: paused, onClose: onClose };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(patch, 1000); });
  else setTimeout(patch, 1000);
  setInterval(patch, 8000);
})(typeof window !== 'undefined' ? window : globalThis);
