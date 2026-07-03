/**
 * server.js
 * API backend that serves the media catalog and persists
 * "watch history" / "time elapsed" so users can resume playback.
 */

const express = require("express");
const path = require("path");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// --- Sample media catalog -------------------------------------------------
// In a real app this would come from a database or a CMS.
const MEDIA_CATALOG = [
  {
    id: "sample-podcast-ep1",
    title: "Syntax Error Ep. 124 — Architecture & Clean Microservices",
    type: "audio",
    category: "Architecture",
    thumbnail: "https://images.unsplash.com/photo-1610116306796-6fea9f4fae38?w=400&q=80",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    durationStr: "12:45"
  },
  {
    id: "sample-podcast-ep2",
    title: "Design Principles — The Logic of Complex Visual Layouts",
    type: "audio",
    category: "Design",
    thumbnail: "https://images.unsplash.com/photo-1541462608141-ad4979e408c9?w=400&q=80",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
    durationStr: "08:12"
  },
  {
    id: "sample-podcast-ep3",
    title: "The Hardware Stack — Microcontrollers & Embedded Systems",
    type: "audio",
    category: "Engineering",
    thumbnail: "https://images.unsplash.com/photo-1608564614172-4699958e78a1?w=400&q=80",
    src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
    durationStr: "15:34"
  },
  {
    id: "big-buck-bunny",
    title: "Cinematic Showcase — Big Buck Bunny Render Test",
    type: "video",
    category: "Video Podcast",
    thumbnail: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg",
    src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    durationStr: "09:56"
  },
  {
    id: "elephants-dream",
    title: "Cinematic Showcase — Elephants Dream Structural Video",
    type: "video",
    category: "Video Podcast",
    thumbnail: "https://upload.wikimedia.org/wikipedia/commons/e/e8/Elephants_Dream_s5_both.jpg",
    src: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    durationStr: "10:53"
  }
];

// --- Routes ----------------------------------------------------------------

// Full catalog, each item merged with the user's saved progress (if any).
app.get("/api/media", async (req, res, next) => {
  try {
    const progressMap = await db.getAllProgress();
    const withProgress = MEDIA_CATALOG.map((item) => ({
      ...item,
      progress: progressMap[item.id] || null,
    }));
    res.json(withProgress);
  } catch (err) {
    next(err);
  }
});

// Progress for a single item.
app.get("/api/progress/:mediaId", async (req, res, next) => {
  try {
    const progress = await db.getProgress(req.params.mediaId);
    res.json(progress || { mediaId: req.params.mediaId, timeElapsed: 0, duration: 0 });
  } catch (err) {
    next(err);
  }
});

// Save/update progress (called periodically + on pause/unload from the client).
app.post("/api/progress/:mediaId", async (req, res, next) => {
  try {
    const { timeElapsed, duration } = req.body;

    if (typeof timeElapsed !== "number" || timeElapsed < 0) {
      return res.status(400).json({ error: "timeElapsed must be a non-negative number" });
    }

    const saved = await db.saveProgress({
      mediaId: req.params.mediaId,
      timeElapsed,
      duration,
    });

    res.json(saved);
  } catch (err) {
    next(err);
  }
});

// Reset progress for one item ("start over").
app.delete("/api/progress/:mediaId", async (req, res, next) => {
  try {
    await db.clearProgress(req.params.mediaId);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// Basic error handler so a DB failure returns JSON instead of crashing.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Podcast/Video library server running at http://localhost:${PORT}`);
});