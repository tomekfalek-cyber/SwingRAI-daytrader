(function (global) {
  'use strict';
  if (global.__CRYPTO_RISK_B__) return;
  global.__CRYPTO_RISK_B__ = true;
  function panel() {
    var host = document.getElementById('pane-desk') || document.body;
    if (!host) return;
    var el = document.getElementById('crypto-risk-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-risk-banner';
      el.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid #854d0e;background:#1c1917;color:#fde68a;font-size:12px';
      host.insertBefore(el, host.firstChild);
    }
    el.textContent = 'RYZYKO CRYPTO: paper <=1% / trade, max 2-3 pozycje, limit dnia. Fee taker ~0.09%x2. Bez PASS walk-forward + >=4 tyg. forward nie zwiekszaj size na realu.';
  }
  function boot() { panel(); setInterval(panel, 15000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 500); });
  else setTimeout(boot, 500);
})(typeof window !== 'undefined' ? window : globalThis);
