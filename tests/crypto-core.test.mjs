import test from 'node:test';
import assert from 'node:assert/strict';
import {
  demoBars, backtest, summarize, walkForward, signalAt, prepare, simulateTrade, DEFAULTS, verdict, perSetup, randomBaseline, percentileOf
} from '../crypto-core.mjs';

test('demo bars length', () => {
  const b = demoBars(10, 1);
  assert.ok(b.length > 100);
});

test('backtest runs and returns finite R', () => {
  const res = backtest(demoBars(60, 3));
  assert.ok(res.trades.length >= 0);
  for (const t of res.trades) assert.ok(Number.isFinite(t.netR));
});

test('entry is next bar open (no look-ahead)', () => {
  const bars = demoBars(30, 5);
  const ctx = prepare(bars);
  for (let i = DEFAULTS.warmup; i < bars.length - 2; i++) {
    const sig = signalAt(ctx, i, DEFAULTS);
    if (!sig) continue;
    const tr = simulateTrade(ctx, sig, DEFAULTS);
    assert.equal(tr.entryIdx, sig.i + 1);
    break;
  }
});

test('walk-forward produces windows', () => {
  const b = demoBars(150, 9);
  const wf = walkForward(b, { trainBars: 1500, testBars: 400, stepBars: 400 });
  assert.ok(wf.windows.length >= 1);
  assert.ok(wf.oos);
});

test('perSetup allowed flag', () => {
  const res = backtest(demoBars(90, 2));
  const rows = perSetup(res.trades, 5);
  assert.ok(Array.isArray(rows));
});

test('verdict fail on empty', () => {
  const v = verdict({ n: 0, sredniaR: 0 }, [], null);
  assert.equal(v.pass, false);
});

test('random baseline returns array', () => {
  const res = backtest(demoBars(40, 7));
  const bl = randomBaseline(res, 20);
  assert.ok(Array.isArray(bl));
  if (res.trades.length) assert.ok(bl.length === 20);
});
