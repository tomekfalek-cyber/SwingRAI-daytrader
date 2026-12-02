/**
 * SwingRAI — Healthy Daytrader pack
 * Cel: daytrade (nie swing), longi w trendzie wzrostowym, krótkie trzymanie, dyscyplina.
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

  function momUp(closes, n) {
    if (!closes || closes.length < n + 1) return false;
    return closes[closes.length - 1] > closes[closes.length - 1 - n] * 1.002;
  }
  function pctCh(closes, n) {
    if (!closes || closes.length < n + 1) return 0;
    var a = closes[closes.length - 1 - n], b = closes[closes.length - 1];
    return a > 0 ? (b - a) / a : 0;
  }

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

    if (sig.buy && sig.shortSignal) {
      if (pump || trendD >= 1) { sig.shortSignal = false; why.push('Conflict→LONG'); }
      else if (dump) { sig.buy = false; why.push('Conflict→SHORT'); }
    }
    sig.why = why;
    return sig;
  }

  function patchAnalyze() {
    if (typeof global.analyzeSwing !== 'function' || global.analyzeSwing.__healthy) return;
    var prev = global.analyzeSwing;
    global.analyzeSwing = async function (sym) {
      var sig = await prev.apply(this, arguments);
      try { sig = fixSignal(sig); } catch (e) {}
      return sig;
    };
    global.analyzeSwing.__healthy = true;
  }

  function patchEdge() {
    if (!global.CRYPTO_EDGE || !global.CRYPTO_EDGE.entryGate || global.CRYPTO_EDGE.entryGate.__healthy) return;
    var prev = global.CRYPTO_EDGE.entryGate;
    global.CRYPTO_EDGE.entryGate = function (sig, ctx) {
      ctx = ctx || {};
      var side = sig.side || (sig.buy ? 'LONG' : (sig.shortSignal ? 'SHORT' : ''));
      var c1 = ctx.closes1h || ctx.closes || [];
      var up = momUp(c1, 3) || momUp(c1, 6);
      var ch = pctCh(c1, 8);
      if (side === 'SHORT' && (up || ch > 0.012))
        return { ok: false, why: 'HEALTHY-DT: no SHORT into strength' };
      var r = prev.call(this, sig, ctx);
      if (side === 'LONG' && r && !r.ok && /score long/i.test(r.why || '') && up &&
          ((sig.finalProb || 0) >= 0.38 || (sig.score || 0) >= 38))
        return { ok: true, why: 'HEALTHY-DT: LONG mom override' };
      return r;
    };
    global.CRYPTO_EDGE.entryGate.__healthy = true;
  }

  function patchOpenShort() {
    if (typeof global.openShortPaper !== 'function' || global.openShortPaper.__healthy) return;
    var prev = global.openShortPaper;
    global.openShortPaper = function (sig) {
      if (sig && (sig.trendD >= 1 || (sig.mom5 != null && sig.mom5 > 0.4))) {
        if (global.log) global.log('HEALTHY-DT: skip SHORT ' + (sig.sym || ''), 'i');
        return;
      }
      return prev.apply(this, arguments);
    };
    global.openShortPaper.__healthy = true;
  }

  function patchCheckPositions() {
    if (typeof global.checkPositions !== 'function' || global.checkPositions.__healthy) return;
    var prev = global.checkPositions;
    global.checkPositions = async function () {
      try {
        var ST = global.ST;
        if (ST && ST.positions && ST.positions.length) {
          var now = Date.now();
          for (var i = 0; i < ST.positions.length; i++) {
            var p = ST.positions[i];
            if (!p || !p.entryTs) continue;
            var age = now - p.entryTs;
            if (age >= DT.softHoldMs && !p.breakeven && p.cp && p.entry && p.cp > p.entry * 1.003) {
              p.sl = Math.max(p.sl || 0, p.entry * 1.001);
              p.breakeven = true;
              if (global.log) global.log('HEALTHY-DT: BE po 2.5h ' + p.sym, 'i');
            }
            if (age >= DT.maxHoldMs && typeof global.closeTrade === 'function') {
              var px = p.cp || p.entry;
              if (global.log) global.log('HEALTHY-DT: TIME-STOP 4h ' + p.sym, 'warn');
              try { await global.closeTrade(p, px, 'DAYTRADE TIME-STOP 4h'); } catch (eC) {}
            }
          }
        }
        if (ST && ST.shortPositions && ST.shortPositions.length && typeof global.closeShortPaper === 'function') {
          var now2 = Date.now();
          ST.shortPositions.slice().forEach(function (sp) {
            if (sp && sp.entryTs && now2 - sp.entryTs >= DT.maxHoldMs) {
              try { global.closeShortPaper(sp, sp.cp || sp.entry, 'DAYTRADE TIME-STOP 4h'); } catch (eS) {}
            }
          });
        }
      } catch (e) {}
      return prev.apply(this, arguments);
    };
    global.checkPositions.__healthy = true;
  }

  function badge() {
    var el = document.getElementById('crypto-healthy-dt-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-healthy-dt-badge';
      el.style.cssText = 'margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid rgba(52,211,153,.45);background:rgba(6,78,59,.4);color:#a7f3d0;font-size:12px;line-height:1.45';
      var host = document.getElementById('tab-dashboard') || document.querySelector('.main') || document.body;
      if (host) host.insertBefore(el, host.firstChild);
    }
    var CFG = global.CFG || {};
    el.innerHTML = '<b>HEALTHY DAYTRADER</b> · TP ' + ((CFG.tp || DT.tp) * 100).toFixed(1) +
      '% / SL ' + ((CFG.sl || DT.sl) * 100).toFixed(1) +
      '% · max hold <b>4h</b> · LONG w trendzie · SHORT tylko na słabości · skan ' +
      (CFG.intervalMin || 3) + ' min';
  }

  function install() {
    enforceCfg();
    patchEdge();
    patchAnalyze();
    patchOpenShort();
    patchCheckPositions();
    badge();
  }

  function boot() {
    install();
    setInterval(install, 4000);
  }

  global.CRYPTO_HEALTHY_DT = DT;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 400); });
  } else {
    setTimeout(boot, 400);
  }
})(typeof window !== 'undefined' ? window : globalThis);
