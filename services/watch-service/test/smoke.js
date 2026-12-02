// Test de bout en bout (stockage memoire) : node test/smoke.js
process.env.ACCESS_TOKEN = 'test-secret-test-secret-test-secret-123456';
delete process.env.MONGO_URI;
const path = require('path');
const assert = require('assert');
const jwt = require('jsonwebtoken');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { start } = require('../server');

const def = protoLoader.loadSync(path.join(__dirname, '..', 'proto', 'watch.proto'),
  { keepCase: true, longs: Number, defaults: true });
const pkg = grpc.loadPackageDefinition(def).streaming.watch.v1;
const md = (t) => { const m = new grpc.Metadata(); if (t) m.set('authorization', 'Bearer ' + t); return m; };
const p = (fn) => new Promise((res, rej) => fn((e, r) => (e ? rej(e) : res(r))));

(async () => {
  const server = await start(50999);
  const c = new pkg.WatchService('localhost:50999', grpc.credentials.createInsecure());
  const tok = jwt.sign({ role: 'USER' }, process.env.ACCESS_TOKEN, { subject: 'a@test.tn' });

  // sans token -> UNAUTHENTICATED
  await assert.rejects(p(cb => c.GetHistory({}, md(null), cb)), e => e.code === grpc.status.UNAUTHENTICATED);
  // token forge -> UNAUTHENTICATED
  await assert.rejects(p(cb => c.GetHistory({}, md('bad.token.x'), cb)), e => e.code === grpc.status.UNAUTHENTICATED);
  // unaire : record + get
  const r = await p(cb => c.RecordProgress({ content_id: 'm1', position_seconds: 95, duration_seconds: 100 }, md(tok), cb));
  assert.strictEqual(r.user_email, 'a@test.tn'); assert.strictEqual(r.completed, true);
  const g = await p(cb => c.GetProgress({ content_id: 'm1' }, md(tok), cb));
  assert.strictEqual(g.position_seconds, 95);
  await assert.rejects(p(cb => c.GetProgress({ content_id: 'nope' }, md(tok), cb)), e => e.code === grpc.status.NOT_FOUND);
  await assert.rejects(p(cb => c.RecordProgress({}, md(tok), cb)), e => e.code === grpc.status.INVALID_ARGUMENT);
  // client streaming
  const sum = await p(cb => {
    const s = c.StreamHeartbeats(md(tok), cb);
    [10, 20, 30].forEach(x => s.write({ content_id: 'm2', position_seconds: x, duration_seconds: 100 }));
    s.end();
  });
  assert.deepStrictEqual([sum.heartbeats_received, sum.last_position_seconds], [3, 30]);
  // historique
  const h = await p(cb => c.GetHistory({ limit: 10 }, md(tok), cb));
  assert.strictEqual(h.items.length, 2);
  // server streaming
  const top = await new Promise((res, rej) => {
    const items = []; const s = c.StreamTopWatched({ limit: 5 }, md(tok));
    s.on('data', i => items.push(i)); s.on('end', () => res(items)); s.on('error', rej);
  });
  assert.strictEqual(top.length, 2);
  console.log('OK - 5 RPC testes (unaire x3, client-streaming, server-streaming) + auth/erreurs');
  server.forceShutdown(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
