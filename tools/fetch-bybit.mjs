#!/usr/bin/env node
// Pobiera świece 5m z publicznego API Bybit do CSV (uruchom lokalnie, wymaga internetu):
//   node tools/fetch-bybit.mjs --days 60 --out data
// Tworzy data/BTCUSDT.csv, ETHUSDT.csv ... (ts_ms,open,high,low,close,volume), posortowane rosnąco.
import { mkdirSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
const opt = { days: 60, out: 'data', syms: 'BTCUSDT,ETHUSDT,SOLUSDT,XRPUSDT,PEPEUSDT' };
for (let i = 0; i < args.length; i++) { if (args[i] === '--days') opt.days = +args[++i]; else if (args[i] === '--out') opt.out = args[++i]; else if (args[i] === '--syms') opt.syms = args[++i]; }
mkdirSync(opt.out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const sym of opt.syms.split(',')) {
  const rows = new Map(); let end = Date.now(); const stop = end - opt.days * 864e5;
  while (end > stop) {
    const url = `https://api.bybit.com/v5/market/kline?category=spot&symbol=${sym}&interval=5&limit=1000&end=${end}`;
    const j = await (await fetch(url)).json();
    const list = (j.result && j.result.list) || [];
    if (!list.length) break;
    for (const k of list) rows.set(+k[0], k);
    end = Math.min(...list.map(k => +k[0])) - 1;
    await sleep(250);
  }
  const out = [...rows.values()].sort((a, b) => +a[0] - +b[0]).map(k => [k[0], k[1], k[2], k[3], k[4], k[5]].join(','));
  writeFileSync(`${opt.out}/${sym}.csv`, out.join('\n') + '\n');
  console.log(sym, out.length, 'świec');
}
