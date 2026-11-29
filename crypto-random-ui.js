(function (global) {
  'use strict';
  if (global.__CRYPTO_RAND_UI__) return;
  global.__CRYPTO_RAND_UI__ = true;
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-random-panel');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-random-panel';
      el.style.cssText = 'margin:6px 0;padding:8px 10px;border-radius:8px;border:1px solid #312e81;background:#1e1b4b;color:#c7d2fe;font-size:11px';
      host.appendChild(el);
    }
    var p = null;
    try { p = localStorage.getItem('CRYPTO_RANDOM_PCT'); } catch (e) {}
    if (p == null || p === '') el.textContent = 'vs RANDOM: localStorage.setItem("CRYPTO_RANDOM_PCT","xx") (cel >=90)';
    else {
      var v = +p;
      el.textContent = 'vs RANDOM: ' + v + (v >= 90 ? ' OK' : ' <90');
    }
  }
  function boot() { panel(); setInterval(panel, 12000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 3500); });
  else setTimeout(boot, 3500);
})(typeof window !== 'undefined' ? window : globalThis);
