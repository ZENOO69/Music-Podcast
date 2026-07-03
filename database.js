/**
 * database.js (MongoDB version)
 * Same function signatures as the file-based version, so server.js
 * doesn't need any changes:
 *   getProgress(mediaId)
 *   getAllProgress()
 *   saveProgress({ mediaId, timeElapsed, duration })
 *   clearProgress(mediaId)
 *
 * Requires: npm install mongoose
 * Set MONGODB_URI in your environment, or it falls back to a local instance.
 */

const mongoose = require("mongoose");

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/podcast-video-library";

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("MongoDB connected:", MONGODB_URI))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });

const progressSchema = new mongoose.Schema(
  {
    mediaId: { type: String, required: true, unique: true, index: true },
    timeElapsed: { type: Number, required: true, default: 0 },
    duration: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: false, updatedAt: "updatedAt" },
  }
);

const Progress = mongoose.model("Progress", progressSchema);

/** Get the saved progress for a single media item. */
async function getProgress(mediaId) {
  const doc = await Progress.findOne({ mediaId }).lean();
  return doc ? formatDoc(doc) : null;
}

/** Get progress for every media item, keyed by mediaId (matches old file-DB shape). */
async function getAllProgress() {
  const docs = await Progress.find({}).lean();
  const map = {};
  docs.forEach((doc) => {
    map[doc.mediaId] = formatDoc(doc);
  });
  return map;
}

/** Save/update progress for a media item (upsert). */
async function saveProgress({ mediaId, timeElapsed, duration }) {
  const existing = await Progress.findOne({ mediaId }).lean();

  const finalDuration = duration ?? existing?.duration ?? 0;
  const completed =
    typeof finalDuration === "number" && finalDuration > 0
      ? timeElapsed / finalDuration >= 0.95
      : existing?.completed || false;

  const updated = await Progress.findOneAndUpdate(
    { mediaId },
    { mediaId, timeElapsed, duration: finalDuration, completed },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return formatDoc(updated);
}

/** Clear progress for one item ("start over" button). */
async function clearProgress(mediaId) {
  await Progress.deleteOne({ mediaId });
}

function formatDoc(doc) {
  return {
    mediaId: doc.mediaId,
    timeElapsed: doc.timeElapsed,
    duration: doc.duration,
    completed: doc.completed,
    updatedAt: doc.updatedAt,
  };
}

module.exports = {
  getProgress,
  getAllProgress,
  saveProgress,
  clearProgress,
};