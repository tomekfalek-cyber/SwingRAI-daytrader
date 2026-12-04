/** Risk banner — daytrade crypto (1% risk, max 3 poz.) */
(function (global) {
  'use strict';
  if (global.__CRYPTO_RISK_BANNER__) return;
  global.__CRYPTO_RISK_BANNER__ = true;
  function paint() {
    var el = document.getElementById('crypto-risk-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-risk-banner';
      el.style.cssText = 'position:fixed;bottom:10px;left:10px;z-index:9990;padding:8px 10px;border-radius:8px;font-size:11px;background:rgba(15,23,42,.94);border:1px solid rgba(251,191,36,.4);color:#fde68a;max-width:320px';
      document.body.appendChild(el);
    }
    var CFG = global.CFG || {};
    el.innerHTML = '<b>DAYTRADE RISK</b> · risk ' + (CFG.riskPct != null ? CFG.riskPct : 1) + '% · maxPos ' +
      (CFG.maxPos != null ? CFG.maxPos : 3) + ' · TP/SL ' + ((CFG.tp || 0.02) * 100).toFixed(1) + '% / ' +
      ((CFG.sl || 0.01) * 100).toFixed(1) + '% · Revolut X spot (LONG real)';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(paint, 800); });
  else setTimeout(paint, 800);
  setInterval(paint, 15000);
})(typeof window !== 'undefined' ? window : globalThis);
