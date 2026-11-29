#!/usr/bin/env node
// Odtwarza rynek przez PRAWDZIWY worker.js (te same funkcje co live) i drukuje raport edge:
// wyniki per setup w R, cienie odrzuconych sygnałów, kill switch, ocena AI.
//   node tools/replay-worker.mjs --demo                 (dane syntetyczne — tylko sprawdzenie działania)
//   node tools/replay-worker.mjs --dir data --days 30   (CSV z tools/fetch-bybit.mjs)
import { readFileSync } from 'node:fs';
import { createReplay, synthData, parseBarsCsv, SYMS } from '../tests/helpers/replay.mjs';
const args = process.argv.slice(2); const opt = { days: 14, dir: 'data', ai: 'monitor' };
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '--demo') opt.demo = true; else if (a === '--dir') opt.dir = args[++i]; else if (a === '--days') opt.days = +args[++i]; else if (a === '--ai') opt.ai = args[++i]; else if (a === '--regime') opt.regime = args[++i]; }

let data, hist = 1500, cycles;
if (opt.demo) {
  const drift = opt.regime === 'down' ? -0.00008 : opt.regime === 'flat' ? 0 : 0.00008;
  ({ data, hist } = synthData({ days: opt.days, drift })); cycles = opt.days * 288;
} else {
  data = {}; for (const s of Object.keys(SYMS)) data[s] = parseBarsCsv(readFileSync(`${opt.dir}/${s}.csv`, 'utf8'));
  const n = Math.min(...Object.values(data).map(b => b.length));
  for (const s of Object.keys(data)) data[s] = data[s].slice(-n);           // wspólna oś czasu
  hist = Math.min(1500, n - 2); cycles = Math.min(opt.days * 288, n - hist - 2);
  if (cycles < 288) { console.error('Za mało danych (potrzeba > 1 dnia poza historią)'); process.exit(1); }
}
const r = await createReplay({ data, hist, workerUrl: new URL('../worker.js', import.meta.url), config: { aiFilter: opt.ai }, withTestExports: true });
try {
  let st; for (let c = 0; c < cycles; c++) st = await r.step(c);
  const { buildEdgeReport, formatEdgeReport } = r.mod.__test;
  const rep = buildEdgeReport(st, { aiFilter: opt.ai, killSwitch: true });
  console.log(`\n=== Odtworzenie ${cycles} cykli (${(cycles / 288).toFixed(1)} dnia), tryb AI: ${opt.ai} ===`);
  console.log(formatEdgeReport(rep));
  console.log('\nPer setup:'); console.table(rep.trades.bySetup);
  if (rep.shadow.byReason.length) { console.log('Cienie (odrzucone sygnały) per powód:'); console.table(rep.shadow.byReason); }
  console.log('\nUwaga: wynik wiarygodny dopiero przy ≥100 transakcjach na realnych danych z kilku okresów. Dane demo są syntetyczne.');
} finally { r.restore(); }
