(function (global) {
  'use strict';
  if (global.__CRYPTO_GONOGO_V2__) return;
  global.__CRYPTO_GONOGO_V2__ = true;
  function decide() {
    var status = 'PAPER-ONLY';
    try {
      var raw = localStorage.getItem('CRYPTO_PAPER_SIM');
      if (raw) {
        var s = JSON.parse(raw).sum;
        if (s) status = s.status === 'GO-PAPER' ? 'GO-PAPER' : (s.status === 'NO-GO' ? 'NO-GO' : 'PAPER-ONLY');
      }
    } catch (e) {}
    return { status: status, live: false };
  }
  function paint() {
    var d = decide();
    var el = document.getElementById('crypto-gonogo-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-gonogo-badge';
      el.style.cssText = 'position:fixed;top:56px;right:12px;z-index:9992;padding:8px 12px;border-radius:8px;font-size:11px;font-weight:700;background:rgba(15,23,42,.94)';
      document.body.appendChild(el);
    }
    var col = d.status === 'GO-PAPER' ? '#86efac' : (d.status === 'NO-GO' ? '#fca5a5' : '#fde68a');
    el.style.color = col;
    el.textContent = d.status + ' · LIVE wyłączone';
  }
  global.CRYPTO_GONOGO = { decide: decide, paint: paint };
  setTimeout(paint, 2500);
  setInterval(paint, 8000);
})(typeof window !== 'undefined' ? window : globalThis);
