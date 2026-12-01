/**
 * SwingRAI Crypto Edge Pack
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_EDGE__) return;
  global.__CRYPTO_EDGE__ = true;
  var FEE = 0.0009;
  function roundTripCostPct() { return FEE * 2 + 0.0002; }
  function netRROk(tpPct, slPct) {
    var rt = roundTripCostPct() * 100;
    var tp = +tpPct, sl = +slPct;
    if (!(sl > 0) || !(tp > 0)) return { ok: false, why: 'brak TP/SL' };
    var net = (tp - rt) / (sl + rt);
    if (net < 1.2) return { ok: false, why: 'net R:R ' + net.toFixed(2) + ' < 1.2 po oplatach' };
    return { ok: true, netRR: net };
  }
  function momUp(closes, n) {
    if (!closes || closes.length < n + 1) return false;
    var a = closes[closes.length - 1 - n], b = closes[closes.length - 1];
    return b > a * 1.002;
  }
  function momDown(closes, n) {
    if (!closes || closes.length < n + 1) return false;
    var a = closes[closes.length - 1 - n], b = closes[closes.length - 1];
    return b < a * 0.998;
  }
  function entryGate(sig, ctx) {
    ctx = ctx || {};
    var side = sig.side || (sig.buy ? 'LONG' : (sig.short || sig.shortSignal ? 'SHORT' : ''));
    if (sig.buy && !side) side = 'LONG';
    if ((sig.shortSignal || sig.short) && side !== 'LONG') side = 'SHORT';
    if (side !== 'LONG' && side !== 'SHORT') return { ok: false, why: 'brak strony' };
    var score = sig.score != null ? +sig.score : (sig.finalProb != null ? +sig.finalProb * 100 : 0);
    var fp = sig.finalProb != null ? +sig.finalProb : score / 100;
    var volR = sig.volR != null ? +sig.volR : 1;
    var vol4 = sig.vol4R != null ? +sig.vol4R : volR;
    if (volR < 0.45 && vol4 < 0.45) return { ok: false, why: 'wolumen martwy (volR)' };
    if (side === 'LONG' && score < 38 && fp < 0.38) {
      var cTmp = ctx.closes1h || ctx.closes || [];
      if (!(cTmp.length > 4 && momUp(cTmp, 3))) return { ok: false, why: 'score long za niski' };
    }
    if (side === 'SHORT' && fp > 0.55) return { ok: false, why: 'finalProb za wysokie na SHORT' };
    var c1 = ctx.closes1h || ctx.closes || [];
    if (side === 'LONG' && c1.length > 6 && momDown(c1, 6) && !momUp(c1, 2))
      return { ok: false, why: 'LONG pod silnym impulsem spadkowym 1h' };
    if (side === 'SHORT' && c1.length > 4 && (momUp(c1, 6) || momUp(c1, 3) || momUp(c1, 2)))
      return { ok: false, why: 'SHORT zablokowany — momentum wzrostowe (daytrade)' };
    var tp = sig.tpPct != null ? sig.tpPct : 1.2;
    var sl = sig.slPct != null ? sig.slPct : 0.8;
    if (tp > 0 && tp < 0.2) tp = tp * 100;
    if (sl > 0 && sl < 0.2) sl = sl * 100;
    var rr = netRROk(tp, sl);
    if (!rr.ok) return rr;
    if (ctx.regime === 'sideways' && side === 'LONG' && score < 48 && !(c1.length > 4 && momUp(c1, 3)))
      return { ok: false, why: 'sideways: long tylko score>=48 lub mom up' };
    try {
      if (global.CRYPTO_OOS && sig.setup) {
        if (!global.CRYPTO_OOS.isAllowed(sig.setup, side))
          return { ok: false, why: 'OOS OFF setup ' + sig.setup + '/' + side };
      }
    } catch (eO) {}
    return { ok: true, why: 'EDGE OK ' + side + ' netRR~' + (rr.netRR != null ? rr.netRR.toFixed(2) : '?') };
  }
  function sizeMult(sig, base) {
    var m = 1;
    if (sig && sig.finalProb >= 0.62) m = 1.1;
    if (sig && sig.volR != null && sig.volR < 0.7) m = 0.85;
    return (base || 1) * m;
  }
  global.CRYPTO_EDGE = { FEE: FEE, roundTripCostPct: roundTripCostPct, netRROk: netRROk, entryGate: entryGate, sizeMult: sizeMult, momUp: momUp, momDown: momDown };
  try {
    var s = document.createElement('script');
    s.src = 'crypto-pack-loader.js?v=v2';
    (document.head || document.documentElement).appendChild(s);
  } catch (e) {}
  if (typeof console !== 'undefined') console.log('[CRYPTO_EDGE] pack active');
})(typeof window !== 'undefined' ? window : globalThis);
