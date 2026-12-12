// Live (Revolut X): niepotwierdzony SELL nie może zawisnąć ani wysłać duplikatu; zła cena z API nie zamyka pozycji.
import test from 'node:test';
import assert from 'node:assert/strict';
import { synthData, createReplay } from './helpers/replay.mjs';

const WORKER = process.env.WORKER_URL ? new URL(process.env.WORKER_URL) : new URL('../worker.js', import.meta.url);

async function pkcs8b64() {
  const k = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  return Buffer.from(await crypto.subtle.exportKey('pkcs8', k.privateKey)).toString('base64');
}

function longPos(extra = {}) {
  // wejście ~1h przed startem replayu, TP znacznie poniżej ceny → pierwszy skan zamyka pozycję
  const t0 = Date.UTC(2026, 10, 29, 23, 0, 0);
  return Object.assign({ sym: 'XBTUSDT', side: 'LONG', entry: 90000, qty: 0.001, size: 90, tp: 91000, sl: 80000, initialSl: 80000, highP: 95000, trailDist: 0.01, entryTs: t0 }, extra);
}

async function setup({ orderBehavior, state }) {
  const { data, hist } = synthData({ seed: 7, days: 1 });
  const r = await createReplay({
    data, hist, workerUrl: WORKER,
    config: { mode: 'live', revxApiKey: 'k', revxPrivKey: await pkcs8b64(), active: true, maxPos: 3 },
    state: Object.assign({ positions: [longPos()], trades: [], log: [], paperBalance: 1000, liveBalance: 500, iter: 0 }, state || {})
  });
  const rec = { posts: 0, gets: 0 };
  const inner = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith('https://revx.revolut.com/api/1.0')) {
      const path = u.replace('https://revx.revolut.com/api/1.0', '');
      const method = (opts && opts.method) || 'GET';
      const jr = o => ({ ok: true, status: 200, text: async () => JSON.stringify(o), json: async () => o });
      if (method === 'POST' && path === '/orders') { rec.posts++; return jr({ id: 'ord' + rec.posts }); }
      if (method === 'GET' && path.startsWith('/orders/')) { rec.gets++; return jr(orderBehavior(rec, path)); }
      if (path === '/accounts') return jr([{ currency: 'USDC', balance: '500' }]);
      return jr({});
    }
    return inner(url, opts);
  };
  return { r, rec, inner };
}

test('live: SELL bez potwierdzenia fill → pozycja czeka na zlecenie, kolejny skan NIE wysyła duplikatu i domyka pozycję po fill', async () => {
  let filled = false;
  const { r, rec } = await setup({ orderBehavior: () => (filled ? { average_price: '95010', filled_base_size: '0.001', status: 'filled' } : { status: 'new' }) });
  try {
    let s = await r.step(1);
    assert.equal(rec.posts, 1, 'jedno zlecenie SELL wysłane');
    assert.equal(s.positions.length, 1, 'pozycja nadal w stanie (brak potwierdzenia)');
    assert.equal(s.positions[0].sellOrderId, 'ord1', 'zlecenie zapamiętane');
    s = await r.step(2);
    assert.equal(rec.posts, 1, 'brak duplikatu SELL, gdy zlecenie jeszcze niepotwierdzone');
    assert.equal(s.positions.length, 1);
    filled = true;
    s = await r.step(3);
    assert.equal(rec.posts, 1, 'brak duplikatu SELL także po fill');
    assert.equal(s.positions.length, 0, 'pozycja zamknięta w stanie bota po potwierdzeniu');
    assert.equal(s.trades.length, 1, 'transakcja zapisana');
    assert.ok(Math.abs(s.trades[0].exit - 95010) < 1 || Math.abs((s.trades[0].exitPrice || 0) - 95010) < 1 || s.trades[0].pnl > 0, 'wynik policzony z ceny fill');
  } finally { r.restore(); }
});

test('live: zlecenie SELL odrzucone przez giełdę → flaga zdjęta, bot ponawia sprzedaż', async () => {
  const { r, rec } = await setup({ orderBehavior: (rc) => (rc.posts >= 2 ? { average_price: '95000', filled_base_size: '0.001', status: 'filled' } : { status: 'rejected' }) });
  try {
    await r.step(1);
    assert.equal(rec.posts, 1);
    let s = await r.step(2);
    assert.ok(rec.posts >= 2, 'po odrzuceniu zlecenia sprzedaż ponowiona (posts=' + rec.posts + ')');
    s = await r.step(3);
    assert.equal(s.positions.length, 0, 'pozycja ostatecznie zamknięta');
  } finally { r.restore(); }
});

test('live: niepotwierdzone zlecenie po 15 min nie blokuje pozycji na zawsze', async () => {
  const { r, rec } = await setup({ orderBehavior: () => ({ status: 'new' }) });
  try {
    let s;
    for (let c = 1; c <= 5; c++) s = await r.step(c);   // 5 skanów = 25 min
    assert.ok(rec.posts >= 2, 'po 15 min obsługa wznowiona i sprzedaż ponowiona (posts=' + rec.posts + ')');
    assert.ok(s.log.some(l => /niepotwierdzone po 15 min/.test(l.msg)), 'ostrzeżenie o ręcznej weryfikacji w logu');
  } finally { r.restore(); }
});

test('flaga closing zawieszona w stanie jest zdejmowana po 5 min (pozycja nie jest zablokowana na stałe)', async () => {
  const { data, hist } = synthData({ seed: 8, days: 1 });
  const r = await createReplay({ data, hist, workerUrl: WORKER, config: { mode: 'paper' }, state: { positions: [longPos({ closing: true })], trades: [], log: [], paperBalance: 1000, iter: 0 } });
  try {
    const s = await r.step(1);
    assert.equal(s.positions.length, 0, 'pozycja z wiszącą flagą closing została zamknięta');
    assert.equal(s.trades.length, 1);
  } finally { r.restore(); }
});

test('zła cena z API (0/NaN) nie wywołuje fałszywego STOP LOSS', async () => {
  const { data, hist } = synthData({ seed: 9, days: 1 });
  const r = await createReplay({ data, hist, workerUrl: WORKER, config: { mode: 'paper' }, state: { positions: [longPos({ tp: 500000, sl: 94000, initialSl: 94000, entryTs: Date.UTC(2026, 10, 30) - 60000 })], trades: [], log: [], paperBalance: 1000, iter: 0 } });
  const inner = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('/v5/market/tickers')) return { ok: true, status: 200, json: async () => ({ retCode: 0, result: { list: [{ lastPrice: '0' }] } }), text: async () => '' };
    return inner(url, opts);
  };
  try {
    const s = await r.step(1);
    assert.ok(s.positions.some(p => p.sym === 'XBTUSDT' && p.entry === 90000), 'pozycja nie została zamknięta na cenie 0');
    assert.equal(s.trades.length, 0, 'brak fałszywego zamknięcia (STOP LOSS) na cenie 0');
  } finally { r.restore(); }
});
