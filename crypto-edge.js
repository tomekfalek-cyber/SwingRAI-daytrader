/**
 * Crypto Edge v4 — daytrade quality gate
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
    var px = +sig.price || 0;
    if (!(px > 0)) return { ok: false, why: 'brak ceny' };
    if (sig.rvol != null && sig.rvol < 0.4) return { ok: false, why: 'martwy wolumen (rvol<0.4)' };
    var closes1h = (ctx && (ctx.closes1h || ctx.closes)) || sig.closes1h || [];
    if (closes1h.length >= 8) {
      var a = closes1h[closes1h.length - 8], b = closes1h[closes1h.length - 1];
      var ch = a > 0 ? (b - a) / a : 0;
      if (side === 'LONG' && ch < -0.02) return { ok: false, why: 'LONG pod impulsem spadkowym 1h' };
      if (side === 'SHORT' && ch > 0.02) return { ok: false, why: 'SHORT pod impulsem wzrostowym 1h' };
      if (side === 'SHORT' && ch > 0.008) return { ok: false, why: 'DAYTRADE: SHORT przy mom. w górę' };
    }
    var tp = +(sig.tpPct || sig.tpDist || 0) || 0.012;
    var sl = +(sig.slPct || sig.slDist || 0) || 0.008;
    if (sl > 0 && (tp - FEE_RT) / (sl + FEE_RT) < 1.25) return { ok: false, why: 'net R:R < 1.25 po opłatach' };
    if (tp > 0 && tp < FEE_RT * 1.8) return { ok: false, why: 'TP nie pokrywa kosztów' };
    var score = +sig.score || 0;
    var fp = +sig.finalProb || 0;
    if (side === 'LONG' && score < 40 && fp < 0.40) return { ok: false, why: 'score/prob long za niskie' };
    if (side === 'SHORT' && score < 45 && fp < 0.45) return { ok: false, why: 'SHORT wymaga wyższego progu' };
    return { ok: true, why: 'edge OK ' + side };
  }

  global.CRYPTO_EDGE = { entryGate: entryGate, FEE_RT: FEE_RT, version: 4 };

  if (typeof document !== 'undefined') {
    ['crypto-paper-market.js?v=v2', 'crypto-paper-sim.js?v=v1', 'crypto-pack-loader.js?v=v4'].forEach(function (src) {
      var base = src.split('?')[0];
      if (document.querySelector('script[src*="' + base + '"]')) return;
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      (document.head || document.documentElement).appendChild(s);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
