/**
 * SwingRAI — Healthy Daytrader pack
 * TP 2% / SL 1%, risk 1%, max 3 poz., minScore 42, maxHold 4h
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_HEALTHY_DT__) return;
  global.__CRYPTO_HEALTHY_DT__ = true;

  var DT = {
    tp: 0.02,
    sl: 0.01,
    trail: 0.008,
    minScore: 42,
    maxPos: 3,
    intervalMin: 3,
    riskPct: 1.0,
    maxHoldMs: 4 * 3600000,
    softHoldMs: 2.5 * 3600000
  };

  function enforceCfg() {
    var CFG = global.CFG;
    if (!CFG) return;
    CFG.tp = Math.min(+CFG.tp || DT.tp, 0.035);
    if (!(CFG.tp > 0) || CFG.tp > 0.05) CFG.tp = DT.tp;
    CFG.sl = Math.min(+CFG.sl || DT.sl, 0.02);
    if (!(CFG.sl > 0) || CFG.sl > 0.03) CFG.sl = DT.sl;
    CFG.trail = Math.min(+CFG.trail || DT.trail, 0.015);
    if (CFG.minScore == null || CFG.minScore > 55) CFG.minScore = DT.minScore;
    if (CFG.maxPos == null || CFG.maxPos > 4) CFG.maxPos = DT.maxPos;
    if (!CFG.intervalMin || CFG.intervalMin > 5 || CFG.intervalMin < 2) CFG.intervalMin = DT.intervalMin;
    if (CFG.riskPct == null || CFG.riskPct > 2) CFG.riskPct = DT.riskPct;
    if (CFG.tp / CFG.sl < 1.5) CFG.tp = Math.max(CFG.tp, CFG.sl * 1.8);
  }

  function fixSignal(sig) {
    if (!sig) return sig;
    var why = Array.isArray(sig.why) ? sig.why.slice() : [];
    var trendD = sig.trendD, rsiD = sig.rsiD, fp = +sig.finalProb || 0;
    var macdH = sig.macdHist, mom5 = sig.mom5, mom10 = sig.mom10;

    var pump = (mom5 != null && mom5 > 0.6) || (mom10 != null && mom10 > 1.2) ||
      (trendD >= 1 && macdH > 0) || trendD === 2;
    var dump = (mom5 != null && mom5 < -0.6) || (mom10 != null && mom10 < -1.2) ||
      (trendD <= -1 && macdH < 0);

    if (pump || (trendD >= 1 && rsiD < 80)) {
      if (sig.shortSignal || sig.scoreShort) {
        sig.shortSignal = false;
        sig.scoreShort = false;
        why.push('HEALTHY-DT: SHORT off (bull/pump)');
      }
    }

    if (!sig.buy && trendD >= 0 && !dump) {
      var longOk = fp >= 0.38 || (sig.score >= 38) ||
        (macdH > 0 && rsiD >= 42 && rsiD <= 74);
      if (longOk && (pump || macdH > 0 || (mom5 != null && mom5 > 0))) {
        sig.buy = true;
        sig.scoreBuy = true;
        why.push('HEALTHY-DT: LONG continuation');
      }
    }
    if (!sig.buy && trendD === 2 && rsiD >= 45 && rsiD <= 76 && fp >= 0.36) {
      sig.buy = true;
      sig.scoreBuy = true;
      why.push('HEALTHY-DT: LONG strong bull');
    }

    sig.why = why;
    return sig;
  }

  function patchAnalyze() {
    if (typeof global.analyzeSwing !== 'function' || global.analyzeSwing.__healthyDt) return;
    var prev = global.analyzeSwing;
    global.analyzeSwing = async function (sym) {
      var sig = await prev.apply(this, arguments);
      try { sig = fixSignal(sig); } catch (e) {}
      return sig;
    };
    global.analyzeSwing.__healthyDt = true;
  }

  function boot() {
    enforceCfg();
    patchAnalyze();
  }

  global.CRYPTO_HEALTHY_DT = DT;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 500); });
  else setTimeout(boot, 500);
  setInterval(boot, 12000);
})(typeof window !== 'undefined' ? window : globalThis);
