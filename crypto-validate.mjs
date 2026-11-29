#!/usr/bin/env node
// node crypto-validate.mjs --demo
// node crypto-validate.mjs data.csv
import { readFileSync } from 'node:fs';
import {
  demoBars, parseCsv, backtest, summarize, walkForward, randomBaseline, percentileOf, verdict, perSetup
} from './crypto-core.mjs';

const args = process.argv.slice(2);
const opt = { demo: false, runs: 200 };
const files = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--demo') opt.demo = true;
  else if (args[i] === '--runs') opt.runs = +args[++i];
  else files.push(args[i]);
}

const sets = opt.demo || !files.length
  ? [{ name: 'DEMO', bars: demoBars(120) }]
  : files.map(f => ({ name: f.split('/').pop(), bars: parseCsv(readFileSync(f, 'utf8')) }));

for (const s of sets) {
  console.log('\n==', s.name, s.bars.length, 'swiec');
  const res = backtest(s.bars);
  console.log('In-sample (nie wystarczy do handlu):');
  console.table([summarize(res.trades)]);
  const bl = randomBaseline(res, opt.runs);
  const sum = summarize(res.trades);
  const pct = bl.length ? percentileOf(sum.sumaR, bl) : null;
  console.log('vs RANDOM percentyl:', pct);

  const wf = walkForward(s.bars);
  console.log('Walk-forward okna:');
  console.table(wf.windows);
  console.log('OOS lacznie:');
  console.table([wf.oos]);
  if (wf.setups.length) {
    console.log('Per setup OOS:');
    console.table(wf.setups);
    console.log('Wklej na Pages (konsola):');
    console.log('CRYPTO_OOS.applyRows(' + JSON.stringify(wf.setups) + ')');
  }
  const v = verdict(wf.oos, wf.windows, pct);
  console.table(v.checks);
  console.log(v.pass ? 'WERDYKT: PASS (na tych danych)' : 'WERDYKT: BRAK UDOWODNIONEJ PRZEWAGI');
}
console.log('\nUwaga: wynik wiarygodny na prawdziwych CSV 5m (>=2-3 pary). To nie jest rekomendacja inwestycyjna.\n');
