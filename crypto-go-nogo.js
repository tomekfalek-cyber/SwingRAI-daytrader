(function (global) {
  'use strict';
  if (global.__CRYPTO_GONOGO__) return;
  global.__CRYPTO_GONOGO__ = true;

  function canTrade() {
    try {
      if (global.CRYPTO_STREAK && global.CRYPTO_STREAK.paused && global.CRYPTO_STREAK.paused()) {
        return { ok: false, why: 'streak pause' };
      }
    } catch (e) {}
    try {
      var CFG = global.CFG || {};
      var pos = (global.state && global.state.positions) || [];
      if (pos.length >= (CFG.maxPos || 3)) return { ok: false, why: 'max positions' };
    } catch (e2) {}
    return { ok: true, why: 'go' };
  }

  function banner() {
    var el = document.getElementById('crypto-gonogo');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-gonogo';
      el.style.cssText = 'position:fixed;top:8px;right:12px;z-index:9991;padding:6px 10px;border-radius:8px;font-size:11px;background:rgba(15,23,42,.94);border:1px solid rgba(52,211,153,.35);color:#a7f3d0';
      document.body.appendChild(el);
    }
    var c = canTrade();
    el.style.borderColor = c.ok ? 'rgba(52,211,153,.45)' : 'rgba(248,113,113,.5)';
    el.style.color = c.ok ? '#a7f3d0' : '#fecaca';
    el.innerHTML = c.ok ? '<b>GO</b> daytrade' : '<b>NO-GO</b> ' + c.why;
  }

  global.CRYPTO_GONOGO = { canTrade: canTrade };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(banner, 900); });
  else setTimeout(banner, 900);
  setInterval(banner, 10000);
})(typeof window !== 'undefined' ? window : globalThis);
