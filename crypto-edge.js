/**
 * Crypto Edge v4 + auto-load paper sim na Pages
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_EDGE_V4__) return;
  global.__CRYPTO_EDGE_V4__ = true;
  global.__CRYPTO_EDGE__ = true;
  var FEE_RT = 0.0016;
  function entryGate(sig, ctx) {
    if (!sig) return { ok: false, why: 'brak sygnału' };
    var side = sig.side || (sig.buy || sig.scoreBuy ? 'LONG' : ((sig.shortSignal || sig.scoreShort) ? 'SHORT' : null));
    if (!side) return { ok: false, why: 'brak strony' };
    if (!(+sig.price > 0)) return { ok: false, why: 'brak ceny' };
    if (sig.rvol != null && sig.rvol < 0.4) return { ok: false, why: 'rvol' };
    var closes1h = (ctx && (ctx.closes1h || ctx.closes)) || sig.closes1h || [];
    if (closes1h.length >= 8) {
      var a = closes1h[closes1h.length - 8], b = closes1h[closes1h.length - 1];
      var ch = a > 0 ? (b - a) / a : 0;
      if (side === 'LONG' && ch < -0.02) return { ok: false, why: 'LONG vs dump 1h' };
      if (side === 'SHORT' && ch > 0.008) return { ok: false, why: 'SHORT vs mom up' };
    }
    var tp = +(sig.tpPct || 0) || 0.012, sl = +(sig.slPct || 0) || 0.008;
    if (sl > 0 && (tp - FEE_RT) / (sl + FEE_RT) < 1.25) return { ok: false, why: 'R:R' };
    return { ok: true, why: 'edge OK ' + side };
  }
  global.CRYPTO_EDGE = { entryGate: entryGate, FEE_RT: FEE_RT, version: 4 };
  if (typeof document !== 'undefined') {
    ['crypto-paper-market.js?v=v2', 'crypto-paper-sim.js?v=v1', 'crypto-go-nogo.js?v=v4', 'crypto-pack-loader.js?v=v4'].forEach(function (src) {
      var base = src.split('?')[0];
      if (document.querySelector('script[src*="' + base + '"]')) return;
      var s = document.createElement('script'); s.src = src; s.async = false;
      (document.head || document.documentElement).appendChild(s);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
