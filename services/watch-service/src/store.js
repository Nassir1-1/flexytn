// Stockage des positions de lecture.
// - MongoDB si MONGO_URI est defini (mode normal / docker compose)
// - Memoire sinon (mode dev / tests, aucune persistance)
const COMPLETED_RATIO = 0.9;

function toReply(d) {
  const duration = d.durationSeconds || 0;
  return {
    user_email: d.userEmail,
    content_id: d.contentId,
    content_type: d.contentType,
    position_seconds: d.positionSeconds,
    duration_seconds: duration,
    completed: duration > 0 && d.positionSeconds / duration >= COMPLETED_RATIO,
    updated_at: new Date(d.updatedAt).getTime(),
  };
}

class MemoryStore {
  constructor() { this.rows = new Map(); }
  async connect() { console.log('[watch] stockage en memoire (MONGO_URI absent)'); }
  async upsert(email, p) {
    const key = `${email}|${p.contentId}`;
    const row = { userEmail: email, ...p, updatedAt: Date.now() };
    this.rows.set(key, row);
    return toReply(row);
  }
  async get(email, contentId) {
    const row = this.rows.get(`${email}|${contentId}`);
    return row ? toReply(row) : null;
  }
  async history(email, limit) {
    return [...this.rows.values()]
      .filter(r => r.userEmail === email)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit).map(toReply);
  }
  async top(limit) {
    const agg = new Map();
    for (const r of this.rows.values()) {
      const a = agg.get(r.contentId) || { content_id: r.contentId, views: 0, completions: 0 };
      a.views += 1;
      if (toReply(r).completed) a.completions += 1;
      agg.set(r.contentId, a);
    }
    return [...agg.values()].sort((a, b) => b.views - a.views).slice(0, limit);
  }
}

class MongoStore {
  async connect() {
    const mongoose = require('mongoose');
    await mongoose.connect(process.env.MONGO_URI);
    const schema = new mongoose.Schema({
      userEmail: { type: String, required: true, index: true },
      contentId: { type: String, required: true, index: true },
      contentType: { type: String, default: 'MOVIE' },
      positionSeconds: { type: Number, default: 0 },
      durationSeconds: { type: Number, default: 0 },
    }, { timestamps: true });
    schema.index({ userEmail: 1, contentId: 1 }, { unique: true });
    this.Model = mongoose.models.WatchProgress || mongoose.model('WatchProgress', schema);
    console.log('[watch] MongoDB connecte');
  }
  _norm(doc) { return doc && { ...doc, updatedAt: doc.updatedAt || new Date() }; }
  async upsert(email, p) {
    const doc = await this.Model.findOneAndUpdate(
      { userEmail: email, contentId: p.contentId },
      { $set: p }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
    return toReply(this._norm(doc));
  }
  async get(email, contentId) {
    const doc = await this.Model.findOne({ userEmail: email, contentId }).lean();
    return doc ? toReply(this._norm(doc)) : null;
  }
  async history(email, limit) {
    const docs = await this.Model.find({ userEmail: email }).sort({ updatedAt: -1 }).limit(limit).lean();
    return docs.map(d => toReply(this._norm(d)));
  }
  async top(limit) {
    const rows = await this.Model.aggregate([
      { $group: {
          _id: '$contentId',
          views: { $sum: 1 },
          completions: { $sum: { $cond: [
            { $and: [{ $gt: ['$durationSeconds', 0] },
                     { $gte: [{ $divide: ['$positionSeconds', '$durationSeconds'] }, COMPLETED_RATIO] }] }, 1, 0] } } } },
      { $sort: { views: -1 } }, { $limit: limit },
    ]);
    return rows.map(r => ({ content_id: r._id, views: r.views, completions: r.completions }));
  }
}

module.exports = () => (process.env.MONGO_URI ? new MongoStore() : new MemoryStore());
