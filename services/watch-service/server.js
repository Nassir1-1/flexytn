const path = require('path');
const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const { authenticate } = require('./src/auth');
const createStore = require('./src/store');

const def = protoLoader.loadSync(path.join(__dirname, 'proto', 'watch.proto'), {
  keepCase: true, longs: Number, defaults: true, oneofs: true,
});
const pkg = grpc.loadPackageDefinition(def).streaming.watch.v1;
const store = createStore();

// Enveloppe : authentifie l'appel, convertit les exceptions en statuts gRPC.
const secured = (fn) => async (call, callback) => {
  try { await fn(call, callback, authenticate(call)); }
  catch (e) {
    const err = { code: e.code ?? grpc.status.INTERNAL, message: e.message || 'Internal error' };
    callback ? callback(err) : call.destroy(err);
  }
};

const clean = (p) => ({
  contentId: p.content_id,
  contentType: p.content_type || 'MOVIE',
  positionSeconds: Math.max(0, p.position_seconds),
  durationSeconds: Math.max(0, p.duration_seconds),
});
const validate = (p) => {
  if (!p.content_id) throw { code: grpc.status.INVALID_ARGUMENT, message: 'content_id is required' };
};

const handlers = {
  RecordProgress: secured(async (call, cb, user) => {
    validate(call.request);
    cb(null, await store.upsert(user.email, clean(call.request)));
  }),

  GetProgress: secured(async (call, cb, user) => {
    const r = await store.get(user.email, call.request.content_id);
    if (!r) throw { code: grpc.status.NOT_FOUND, message: 'No progress for this content' };
    cb(null, r);
  }),

  GetHistory: secured(async (call, cb, user) => {
    cb(null, { items: await store.history(user.email, call.request.limit || 20) });
  }),

  // Client streaming : on garde la derniere position recue et on persiste a la fin du flux.
  StreamHeartbeats: (call, callback) => {
    let user, count = 0, last = null;
    try { user = authenticate(call); } catch (e) { return callback(e); }
    call.on('data', (p) => { count += 1; last = p; });
    call.on('end', async () => {
      try {
        if (last) { validate(last); await store.upsert(user.email, clean(last)); }
        callback(null, { heartbeats_received: count, last_position_seconds: last ? last.position_seconds : 0 });
      } catch (e) { callback({ code: e.code ?? grpc.status.INTERNAL, message: e.message }); }
    });
  },

  // Server streaming : un message par contenu, classe par nombre de vues.
  StreamTopWatched: async (call) => {
    try {
      authenticate(call);
      for (const item of await store.top(call.request.limit || 10)) call.write(item);
      call.end();
    } catch (e) { call.destroy({ code: e.code ?? grpc.status.INTERNAL, message: e.message }); }
  },
};

async function start(port = process.env.GRPC_PORT || 50051) {
  await store.connect();
  const server = new grpc.Server();
  server.addService(pkg.WatchService.service, handlers);
  await new Promise((resolve, reject) =>
    server.bindAsync(`0.0.0.0:${port}`, grpc.ServerCredentials.createInsecure(),
      (err, p) => (err ? reject(err) : resolve(p))));
  console.log(`[watch] gRPC WatchService en ecoute sur :${port}`);
  return server;
}

if (require.main === module) start().catch((e) => { console.error(e); process.exit(1); });
module.exports = { start };
