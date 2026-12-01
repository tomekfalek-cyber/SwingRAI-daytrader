/**
 * SwingRAI Daytrade Fix — longi w trendzie wzrostowym, bez swingu.
 * Problem: przy +3% rynku score spada (RSI "wykupiony") → bot szuka SHORT.
 * Daytrader ma preferować kontynuację LONGa w bull, a SHORT tylko na realnej słabości.
 */
(function (global) {
  'use strict';
  if (global.__CRYPTO_DT_FIX__) return;
  global.__CRYPTO_DT_FIX__ = true;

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
  function pctChange(closes, n) {
    if (!closes || closes.length < n + 1) return 0;
    var a = closes[closes.length - 1 - n], b = closes[closes.length - 1];
    if (!(a > 0)) return 0;
    return (b - a) / a;
  }

  function patchEdge() {
    if (!global.CRYPTO_EDGE || !global.CRYPTO_EDGE.entryGate) return;
    if (global.CRYPTO_EDGE.entryGate.__dtFix) return;
    var prev = global.CRYPTO_EDGE.entryGate;
    global.CRYPTO_EDGE.entryGate = function (sig, ctx) {
      ctx = ctx || {};
      var side = sig.side || (sig.buy ? 'LONG' : (sig.shortSignal || sig.short ? 'SHORT' : ''));
      var c1 = ctx.closes1h || ctx.closes || [];
      var up = momUp(c1, 6) || momUp(c1, 3);
      var dn = momDown(c1, 6) || momDown(c1, 3);
      var ch = pctChange(c1, 12);

      if (side === 'SHORT' && (up || ch > 0.015)) {
        return { ok: false, why: 'DAYTRADE: SHORT zablokowany — momentum w górę (' + (ch * 100).toFixed(1) + '%)' };
      }
      if (side === 'LONG' && dn && ch < -0.025 && !momUp(c1, 2)) {
        return { ok: false, why: 'DAYTRADE: LONG zablokowany — silny impuls spadkowy' };
      }

      var r = prev.call(this, sig, ctx);
      if (!r) return r;

      if (side === 'LONG' && r.ok === false && /score long za niski|sideways/i.test(r.why || '')) {
        if (up && (sig.finalProb >= 0.40 || (sig.score != null && sig.score >= 40))) {
          return { ok: true, why: 'DAYTRADE: LONG kontynuacja (momentum up, override score)' };
        }
      }
      return r;
    };
    global.CRYPTO_EDGE.entryGate.__dtFix = true;
  }

  function fixSignal(sig) {
    if (!sig) return sig;
    var why = Array.isArray(sig.why) ? sig.why.slice() : (sig.why ? [String(sig.why)] : []);
    var trendD = sig.trendD;
    var rsiD = sig.rsiD;
    var fp = sig.finalProb;
    var macdH = sig.macdHist;
    var mom5 = sig.mom5;
    var mom10 = sig.mom10;

    var pump = (mom5 != null && mom5 > 0.8) || (mom10 != null && mom10 > 1.5) ||
      (trendD >= 1 && macdH > 0) || (trendD === 2);
    var dump = (mom5 != null && mom5 < -0.8) || (mom10 != null && mom10 < -1.5) ||
      (trendD <= -1 && macdH < 0);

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
        why.push('DAYTRADE: LONG kontynuacja (trend/mom up, nie tylko oversold)');
      }
    }

    if (!sig.buy && trendD === 2 && rsiD >= 48 && rsiD <= 75 && fp >= 0.38) {
      sig.buy = true;
      sig.scoreBuy = true;
      why.push('DAYTRADE: LONG w silnym bull (trendD=2)');
    }

    if (sig.buy && sig.shortSignal) {
      if (pump || trendD >= 1) {
        sig.shortSignal = false;
        why.push('Conflict→LONG (daytrade pump)');
      } else if (dump || trendD <= -1) {
        sig.buy = false;
        why.push('Conflict→SHORT (daytrade dump)');
      }
    }

    sig.why = why;
    return sig;
  }

  function patchAnalyze() {
    if (typeof global.analyzeSwing !== 'function') return;
    if (global.analyzeSwing.__dtFix) return;
    var prev = global.analyzeSwing;
    global.analyzeSwing = async function (sym) {
      var sig = await prev.apply(this, arguments);
      try { sig = fixSignal(sig); } catch (e) {}
      return sig;
    };
    global.analyzeSwing.__dtFix = true;
  }

  function patchOpenShort() {
    if (typeof global.openShortPaper !== 'function') return;
    if (global.openShortPaper.__dtFix) return;
    var prev = global.openShortPaper;
    global.openShortPaper = function (sig) {
      if (sig && (sig.trendD >= 1 || (sig.mom5 != null && sig.mom5 > 0.5))) {
        if (global.log) global.log('DAYTRADE: pomijam SHORT paper ' + (sig.sym || '') + ' — momentum w górę', 'i');
        return;
      }
      return prev.apply(this, arguments);
    };
    global.openShortPaper.__dtFix = true;
  }

  function ensureDayCfg() {
    var CFG = global.CFG;
    if (!CFG) return;
    if (CFG.tp == null || CFG.tp > 0.05) CFG.tp = 0.02;
    if (CFG.sl == null || CFG.sl > 0.03) CFG.sl = 0.01;
    if (CFG.minScore == null || CFG.minScore > 55) CFG.minScore = 42;
    if (!CFG.intervalMin || CFG.intervalMin > 5) CFG.intervalMin = 3;
    if (CFG.maxPos == null || CFG.maxPos > 4) CFG.maxPos = 3;
  }

  function badge() {
    var el = document.getElementById('crypto-dt-fix-badge');
    if (!el) {
      el = document.createElement('div');
      el.id = 'crypto-dt-fix-badge';
      el.style.cssText = 'margin:8px 0;padding:8px 12px;border-radius:10px;border:1px solid rgba(52,211,153,.35);background:rgba(6,78,59,.35);color:#a7f3d0;font-size:12px';
      var host = document.getElementById('tab-dashboard') || document.querySelector('.tab-pane') || document.body;
      if (host) host.insertBefore(el, host.firstChild);
    }
    el.innerHTML = '<b>DAYTRADE FIX</b> · Longi w trendzie wzrostowym (kontynuacja) · SHORT tylko przy realnej słabości · bez biasu „tylko short na pumpie”';
  }

  function install() {
    ensureDayCfg();
    patchEdge();
    patchAnalyze();
    patchOpenShort();
    badge();
  }

  function boot() {
    install();
    setInterval(install, 5000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 500); });
  } else {
    setTimeout(boot, 500);
  }
})(typeof window !== 'undefined' ? window : globalThis);
