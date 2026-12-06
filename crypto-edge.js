/**
 * Crypto Edge v5 — daytrade + market bias + load precision/sim
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_EDGE_V5__) return;
  global.__CRYPTO_EDGE_V5__ = true;
  global.__CRYPTO_EDGE__ = true;
  var FEE_RT = 0.0016;

  function entryGate(sig, ctx) {
    if (!sig) return { ok: false, why: 'brak sygnału' };
    var side = sig.side || (sig.buy || sig.scoreBuy ? 'LONG' : ((sig.shortSignal || sig.scoreShort) ? 'SHORT' : null));
    if (!side) return { ok: false, why: 'brak strony' };
    if (!(+sig.price > 0)) return { ok: false, why: 'brak ceny' };
    if (sig.rvol != null && sig.rvol < 0.4) return { ok: false, why: 'rvol<0.4' };

    var closes1h = (ctx && (ctx.closes1h || ctx.closes)) || sig.closes1h || [];
    if (closes1h.length >= 8) {
      var a = closes1h[closes1h.length - 8], b = closes1h[closes1h.length - 1];
      var ch = a > 0 ? (b - a) / a : 0;
      if (side === 'LONG' && ch < -0.02) return { ok: false, why: 'LONG vs dump 1h' };
      if (side === 'SHORT' && ch > 0.008) return { ok: false, why: 'SHORT vs mom up' };
    }
    if (side === 'SHORT' && ctx && ctx.btcCh24 > 3) {
      return { ok: false, why: 'SHORT zablokowany: BTC 24h mocno zielony' };
    }

    var tp = +(sig.tpPct || sig.tpDist || 0) || 0.014;
    var sl = +(sig.slPct || sig.slDist || 0) || 0.008;
    if (sl > 0 && (tp - FEE_RT) / (sl + FEE_RT) < 1.05) return { ok: false, why: 'net R:R < 1.05' };
    var score = +sig.score || 0, fp = +sig.finalProb || 0;
    if (side === 'LONG' && score < 42 && fp < 0.42) return { ok: false, why: 'score long' };
    if (side === 'SHORT' && score < 50 && fp < 0.48) return { ok: false, why: 'score short' };
    return { ok: true, why: 'edge OK ' + side };
  }

  global.CRYPTO_EDGE = { entryGate: entryGate, FEE_RT: FEE_RT, version: 5 };

  if (typeof document !== 'undefined') {
    ['crypto-paper-market.js?v=v3', 'crypto-paper-sim.js?v=v2', 'crypto-precision-desk.js?v=v1', 'crypto-go-nogo.js?v=v5', 'crypto-pack-loader.js?v=v5'].forEach(function (src) {
      var base = src.split('?')[0];
      if (document.querySelector('script[src*="' + base + '"]')) return;
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      (document.head || document.documentElement).appendChild(s);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
