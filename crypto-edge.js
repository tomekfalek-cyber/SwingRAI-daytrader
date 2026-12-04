/**
 * Crypto Edge — filtr wejść daytrade (wolumen, momentum, R:R po opłatach Revolut X)
 * + auto-load daytrade pack na GitHub Pages
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_EDGE__) return;
  global.__CRYPTO_EDGE__ = true;

  var FEE_RT = 0.0016; // ~round-trip Revolut X approx

  function entryGate(sig, ctx) {
    if (!sig) return { ok: false, why: 'brak sygnału' };
    var side = (sig.buy || sig.scoreBuy) ? 'LONG' : ((sig.shortSignal || sig.scoreShort) ? 'SHORT' : null);
    if (!side) return { ok: false, why: 'brak strony' };

    var px = +sig.price || 0;
    var atr = +sig.atrD || 0;
    if (!(px > 0)) return { ok: false, why: 'brak ceny' };

    // Martwy wolumen
    if (sig.rvol != null && sig.rvol < 0.35) return { ok: false, why: 'martwy wolumen (rvol)' };

    var closes1h = (ctx && ctx.closes1h) || sig.closes1h || [];
    if (closes1h.length >= 6) {
      var a = closes1h[closes1h.length - 6], b = closes1h[closes1h.length - 1];
      var ch = a > 0 ? (b - a) / a : 0;
      if (side === 'LONG' && ch < -0.025) return { ok: false, why: 'LONG pod silnym impulsem spadkowym 1h' };
      if (side === 'SHORT' && ch > 0.025) return { ok: false, why: 'SHORT pod silnym impulsem wzrostowym 1h' };
    }

    // Net R:R po kosztach
    var tp = +(sig.tpDist || 0) || (+sig.tpPct || 0.02);
    var sl = +(sig.slDist || 0) || (+sig.slPct || 0.01);
    if (sl > 0 && tp / sl < 1.3) return { ok: false, why: 'R:R netto za słabe po opłatach' };
    if (tp > 0 && tp < FEE_RT * 1.5) return { ok: false, why: 'TP nie pokrywa kosztów rundy' };

    var score = +sig.score || 0;
    var fp = +sig.finalProb || 0;
    if (side === 'LONG' && score < 38 && fp < 0.38) return { ok: false, why: 'score long za niski' };

    return { ok: true, why: 'edge OK ' + side };
  }

  global.CRYPTO_EDGE = { entryGate: entryGate, FEE_RT: FEE_RT };
})(typeof window !== 'undefined' ? window : globalThis);

/* Auto-load daytrade pack on GitHub Pages */
(function () {
  if (typeof document === 'undefined') return;
  var files = [
    'crypto-healthy-dt.js?v=dt3',
    'crypto-daytrade-fix.js?v=dt3',
    'crypto-risk-banner.js?v=dt3',
    'crypto-go-nogo.js?v=dt3',
    'crypto-streak-guard.js?v=dt3'
  ];
  function load(i) {
    if (i >= files.length) return;
    var base = files[i].split('?')[0];
    if (document.querySelector('script[src*="' + base + '"]')) return load(i + 1);
    var s = document.createElement('script');
    s.src = files[i];
    s.async = false;
    s.onload = function () { load(i + 1); };
    s.onerror = function () { load(i + 1); };
    (document.head || document.documentElement).appendChild(s);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(function () { load(0); }, 200); });
  else setTimeout(function () { load(0); }, 200);
})();
