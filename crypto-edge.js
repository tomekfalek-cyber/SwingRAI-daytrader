/**
 * Crypto Edge — filtr wejść daytrade + auto-load paper market na Pages
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_EDGE__) return;
  global.__CRYPTO_EDGE__ = true;

  var FEE_RT = 0.0016;

  function entryGate(sig, ctx) {
    if (!sig) return { ok: false, why: 'brak sygnału' };
    var side = (sig.buy || sig.scoreBuy) ? 'LONG' : ((sig.shortSignal || sig.scoreShort) ? 'SHORT' : null);
    if (!side) return { ok: false, why: 'brak strony' };

    var px = +sig.price || 0;
    if (!(px > 0)) return { ok: false, why: 'brak ceny' };

    if (sig.rvol != null && sig.rvol < 0.35) return { ok: false, why: 'martwy wolumen (rvol)' };

    var closes1h = (ctx && ctx.closes1h) || sig.closes1h || [];
    if (closes1h.length >= 6) {
      var a = closes1h[closes1h.length - 6], b = closes1h[closes1h.length - 1];
      var ch = a > 0 ? (b - a) / a : 0;
      if (side === 'LONG' && ch < -0.025) return { ok: false, why: 'LONG pod silnym impulsem spadkowym 1h' };
      if (side === 'SHORT' && ch > 0.025) return { ok: false, why: 'SHORT pod silnym impulsem wzrostowym 1h' };
    }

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

/* Auto-load paper market + pack on GitHub Pages */
(function () {
  if (typeof document === 'undefined') return;
  ['crypto-paper-market.js?v=v1', 'crypto-pack-loader.js?v=v3'].forEach(function (src) {
    var base = src.split('?')[0];
    if (document.querySelector('script[src*="' + base + '"]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    (document.head || document.documentElement).appendChild(s);
  });
})();
