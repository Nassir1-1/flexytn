// Client gRPC vers le Watch-Service. Le token JWT de l'appelant est propage dans les metadata.
const path = require("path");
const grpc = require("@grpc/grpc-js");
const protoLoader = require("@grpc/proto-loader");

const def = protoLoader.loadSync(path.join(__dirname, "..", "..", "proto", "watch.proto"), {
  keepCase: true, longs: Number, defaults: true, oneofs: true,
});
const pkg = grpc.loadPackageDefinition(def).streaming.watch.v1;

const client = new pkg.WatchService(
  process.env.WATCH_GRPC_ADDR || "localhost:50051",
  grpc.credentials.createInsecure()
);

const meta = (req) => {
  const m = new grpc.Metadata();
  m.set("authorization", req.headers["authorization"] || "");
  return m;
};
const call = (method) => (req, payload) =>
  new Promise((resolve, reject) =>
    client[method](payload, meta(req), { deadline: Date.now() + 5000 },
      (err, res) => (err ? reject(err) : resolve(res))));

const topWatched = (req, limit) =>
  new Promise((resolve, reject) => {
    const items = [];
    const stream = client.StreamTopWatched({ limit }, meta(req));
    stream.on("data", (i) => items.push(i));
    stream.on("end", () => resolve(items));
    stream.on("error", reject);
  });

module.exports = {
  recordProgress: call("RecordProgress"),
  getProgress: call("GetProgress"),
  getHistory: call("GetHistory"),
  topWatched,
};
