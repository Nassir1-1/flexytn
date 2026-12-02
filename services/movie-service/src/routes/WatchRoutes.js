// Passerelle REST -> gRPC : le navigateur parle REST, le Movie-Service parle gRPC au Watch-Service.
const express = require("express");
const grpc = require("@grpc/grpc-js");
const router = express.Router();
const authenticateToken = require("../middleware/authMiddleware");
const watch = require("../grpc/watchClient");

const HTTP = {
  [grpc.status.INVALID_ARGUMENT]: 400,
  [grpc.status.UNAUTHENTICATED]: 401,
  [grpc.status.NOT_FOUND]: 404,
  [grpc.status.DEADLINE_EXCEEDED]: 504,
  [grpc.status.UNAVAILABLE]: 503,
};
const fail = (res, err) => res.status(HTTP[err.code] || 500).json({ message: err.details || err.message });

// IMPORTANT : ces routes doivent etre montees AVANT "/:id" de MovieRoutes.
router.get("/me/history", authenticateToken(["Admin", "User"]), async (req, res) => {
  try { res.json((await watch.getHistory(req, { limit: Number(req.query.limit) || 20 })).items); }
  catch (e) { fail(res, e); }
});

router.get("/stats/top", authenticateToken(["Admin", "User"]), async (req, res) => {
  try { res.json(await watch.topWatched(req, Number(req.query.limit) || 10)); }
  catch (e) { fail(res, e); }
});

router.get("/:id/progress", authenticateToken(["Admin", "User"]), async (req, res) => {
  try { res.json(await watch.getProgress(req, { content_id: req.params.id })); }
  catch (e) { fail(res, e); }
});

router.put("/:id/progress", authenticateToken(["Admin", "User"]), async (req, res) => {
  const { positionSeconds = 0, durationSeconds = 0, contentType = "MOVIE" } = req.body || {};
  try {
    res.json(await watch.recordProgress(req, {
      content_id: req.params.id, content_type: contentType,
      position_seconds: positionSeconds, duration_seconds: durationSeconds,
    }));
  } catch (e) { fail(res, e); }
});

module.exports = router;
