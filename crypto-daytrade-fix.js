/**
 * SwingRAI Daytrade Fix — longi w trendzie, TP/SL daytrade, maxHold 4h
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_DAYTRADE_FIX__) return;
  global.__CRYPTO_DAYTRADE_FIX__ = true;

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
    var why = Array.isArray(sig.why) ? sig.why.slice() : (sig.why ? [String(sig.why)] : []);
    var trendD = sig.trendD, rsiD = sig.rsiD, fp = sig.finalProb;
    var macdH = sig.macdHist, mom5 = sig.mom5, mom10 = sig.mom10;

    var pump = (mom5 != null && mom5 > 0.8) || (mom10 != null && mom10 > 1.5) ||
      (trendD >= 1 && macdH > 0) || (trendD === 2);
    var dump = (mom5 != null && mom5 < -0.8) || (mom10 != null && mom10 < -1.5) ||
      (trendD <= -1 && macdH < 0);

    // Revolut X = spot: SHORT tylko paper/info w silnym dumpie
    if (pump || (trendD >= 1 && rsiD < 78)) {
      if (sig.shortSignal || sig.scoreShort) {
        sig.shortSignal = false;
        sig.scoreShort = false;
        why.push('DAYTRADE: SHORT off — rynek w górę / bull bias');
      }
    }

    if (!sig.buy && trendD >= 0 && !dump) {
      var longOk = (fp >= 0.40) || (sig.score >= 40) || (macdH > 0 && rsiD >= 45 && rsiD <= 72);
      if (longOk && (pump || macdH > 0 || (mom5 != null && mom5 > 0))) {
        sig.buy = true;
        sig.scoreBuy = true;
        why.push('DAYTRADE: LONG kontynuacja');
      }
    }

    if (!sig.buy && trendD === 2 && rsiD >= 48 && rsiD <= 75 && fp >= 0.38) {
      sig.buy = true;
      sig.scoreBuy = true;
      why.push('DAYTRADE: LONG w silnym bull');
    }

    if (sig.buy && sig.shortSignal) {
      if (pump || trendD >= 1) { sig.shortSignal = false; why.push('Conflict→LONG');
      } else if (dump || trendD <= -1) { sig.buy = false; why.push('Conflict→SHORT'); }
    }

    sig.why = why;
    return sig;
  }

  function patchAnalyze() {
    if (typeof global.analyzeSwing !== 'function' || global.analyzeSwing.__dtFix) return;
    var prev = global.analyzeSwing;
    global.analyzeSwing = async function (sym) {
      var sig = await prev.apply(this, arguments);
      try { sig = fixSignal(sig); } catch (e) {}
      return sig;
    };
    global.analyzeSwing.__dtFix = true;
  }

  function patchEdge() {
    if (!global.CRYPTO_EDGE || typeof global.CRYPTO_EDGE.entryGate !== 'function') return;
    if (global.CRYPTO_EDGE.entryGate.__dtFix) return;
    var prev = global.CRYPTO_EDGE.entryGate;
    global.CRYPTO_EDGE.entryGate = function (sig, ctx) {
      try {
        if (sig && (sig.buy || sig.scoreBuy) && sig.trendD >= 0) {
          var r = prev.call(this, sig, ctx);
          if (r && r.ok === false && /score long za niski|sideways/i.test(r.why || '')) {
            if ((sig.finalProb >= 0.40) || (sig.score >= 40)) {
              return { ok: true, why: 'DAYTRADE: LONG kontynuacja override' };
            }
          }
          return r;
        }
      } catch (e) {}
      return prev.call(this, sig, ctx);
    };
    global.CRYPTO_EDGE.entryGate.__dtFix = true;
  }

  function timeStopTick() {
    try {
      var now = Date.now();
      var pos = global.state && global.state.positions;
      if (!Array.isArray(pos)) return;
      pos.forEach(function (p) {
        if (!p || !p.entryTs) return;
        var age = now - p.entryTs;
        if (age >= DT.maxHoldMs && typeof global.closeTrade === 'function') {
          try { global.closeTrade(p, 'time-stop daytrade 4h'); } catch (e) {}
        }
      });
    } catch (e2) {}
  }

  function boot() {
    enforceCfg();
    patchAnalyze();
    patchEdge();
    timeStopTick();
  }

  global.CRYPTO_DAYTRADE = DT;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 600); });
  else setTimeout(boot, 600);
  setInterval(boot, 10000);
  setInterval(timeStopTick, 60000);
})(typeof window !== 'undefined' ? window : globalThis);
