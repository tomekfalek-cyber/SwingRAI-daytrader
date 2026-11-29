// Testy modułu EDGE MONITOR w worker.js: shadow trades, kill switch, bramka AI, raport.
import test from 'node:test';
import assert from 'node:assert/strict';
import { synthData, createReplay } from './helpers/replay.mjs';

const WORKER = new URL('../worker.js', import.meta.url);

test('transakcje zapisują R-multiple i setup; cienie zbierają odrzucone sygnały z powodem i wynikiem', { timeout: 150000 }, async () => {
  const { data, hist } = synthData({ seed: 7, days: 1 });
  const r = await createReplay({ data, hist, workerUrl: WORKER });
  try {
    let st; for (let c = 0; c < 288; c++) st = await r.step(c);
    const withR = (st.trades || []).filter(t => typeof t.rMult === 'number');
    assert.ok(withR.length >= 3, 'zamknięte transakcje powinny mieć rMult: ' + withR.length);
    assert.ok(withR.every(t => t.setupType), 'transakcje powinny mieć setupType');
    const sh = st.shadow;
    assert.ok(sh && (sh.open.length + sh.done.length) > 0, 'brak cieni (odrzuconych sygnałów)');
    const reasons = Object.keys(sh.stats || {});
    assert.ok(reasons.length >= 1, 'cienie powinny mieć rozstrzygnięte wyniki per powód');
    for (const k of reasons) assert.ok(sh.stats[k].n >= 1 && isFinite(sh.stats[k].sumR));
  } finally { r.restore(); }
});

test('kill switch: zła średnia R z 30 transakcji wstrzymuje wejścia; wyłączony przełącznik nie blokuje', { timeout: 150000 }, async () => {
  const run = async (killSwitch) => {
    const { data, hist } = synthData({ seed: 11, days: 1 });
    const r = await createReplay({ data, hist, workerUrl: WORKER, config: { killSwitch } });
    try {
      await r.step(0);
      const st = r.read(); const now = r.now();
      st.trades = Array.from({ length: 30 }, (_, i) => ({ sym: 'BTCUSDT', side: 'LONG', pnl: -1, pnlPct: -1, rMult: -0.6, ts: now - (i + 1) * 60000, score: 50, finalProb: 0.5, setupType: 'mixed' }));
      st.killSeedTs = now;
      r.store.set('state', JSON.stringify(st));
      const first = await r.step(1); let last = first; for (let c = 2; c < 120; c++) last = await r.step(c);
      last.firstLog = first.log;
      return last;
    } finally { r.restore(); }
  };
  const on = await run(true);
  assert.ok(on.killUntil > 0, 'kill switch powinien się uruchomić');
  assert.equal((on.positions || []).filter(p => p.entryTs > on.killSeedTs).length, 0, 'przy aktywnym kill switchu nie wolno otwierać nowych pozycji');
  assert.ok((on.firstLog || []).some(l => /KILL SWITCH/.test(l.msg)), 'brak wpisu KILL SWITCH w dzienniku po pierwszym cyklu');
  const off = await run(false);
  assert.ok(!off.killUntil, 'wyłączony kill switch nie powinien się uruchamiać');
  assert.ok((off.positions || []).filter(p => p.entryTs > off.killSeedTs).length + (off.trades || []).filter(t => t.entryTs > off.killSeedTs).length > 0, 'bez kill switcha bot powinien otwierać pozycje (kontrola testu)');
});

test('bramka AI: ocenia forward korelację finalProb vs R względem samych reguł (score)', { timeout: 60000 }, async () => {
  const { data, hist } = synthData({ seed: 3, days: 1 });
  const r = await createReplay({ data, hist, workerUrl: WORKER, withTestExports: true });
  try {
    const { aiEdgeStatus } = r.mod.__test;
    assert.equal(aiEdgeStatus({ trades: [] }).enabled, false);
    // Przypadek A: R zależy od score, a finalProb to szum → AI nie dowodzi przewagi
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const mk = (f) => Array.from({ length: 120 }, (_, i) => { const score = 30 + rnd() * 40, noise = rnd(); return { rMult: f(score, noise), score, finalProb: rnd(), ts: i }; });
    const A = aiEdgeStatus({ trades: mk((s, n) => (s - 50) / 30 + (n - 0.5)) });
    assert.equal(A.enabled, false, 'AI-szum nie może zostać uznane za wartościowe');
    // Przypadek B: finalProb niesie informację ponad score → AI włączone
    const B = aiEdgeStatus({ trades: Array.from({ length: 120 }, (_, i) => { const score = 30 + rnd() * 40, fp = rnd(); return { rMult: (fp - 0.5) * 3 + (rnd() - 0.5) * 0.5, score, finalProb: fp, ts: i }; }) });
    assert.equal(B.enabled, true, 'AI z realną informacją powinno zostać uznane');
  } finally { r.restore(); }
});

test('raport edge: statystyki per setup, cienie per powód, status AI i uwagi; format tekstowy', { timeout: 60000 }, async () => {
  const { data, hist } = synthData({ seed: 4, days: 1 });
  const r = await createReplay({ data, hist, workerUrl: WORKER, withTestExports: true });
  try {
    const { buildEdgeReport, formatEdgeReport } = r.mod.__test;
    const trades = [
      ...Array.from({ length: 40 }, (_, i) => ({ side: 'LONG', setupType: 'breakout', rMult: i % 2 ? 1 : -1, score: 50, finalProb: 0.5, ts: i })),
      ...Array.from({ length: 5 }, (_, i) => ({ side: 'SHORT', setupType: 'mean_rev', rMult: 0.5, score: 50, finalProb: 0.5, ts: i }))
    ];
    const state = { trades, shadow: { open: [], done: [], stats: { 'Za mala pozycja': { n: 20, sumR: 8, wins: 13 }, 'Korelacja': { n: 20, sumR: -9, wins: 5 } }, lastAt: {} } };
    const rep = buildEdgeReport(state, { aiFilter: 'monitor' });
    assert.equal(rep.trades.n, 45);
    const bo = rep.trades.bySetup.find(x => x.setup === 'breakout/LONG');
    assert.equal(bo.n, 40); assert.equal(bo.reliable, true);
    assert.equal(rep.trades.bySetup.find(x => x.setup === 'mean_rev/SHORT').reliable, false);
    assert.ok(rep.notes.some(n => /poluzowanie/.test(n)), 'powinna być uwaga o bramce odrzucającej zyskowne sygnały');
    assert.ok(rep.notes.some(n => /dobrze filtruje/.test(n)));
    assert.ok(rep.notes.some(n => /Za malo transakcji/.test(n)));
    const txt = formatEdgeReport(rep);
    assert.match(txt, /RAPORT EDGE/); assert.match(txt, /Kill switch/);
  } finally { r.restore(); }
});
