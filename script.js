// script.js
// Renders the media library, plays the selected item, and keeps
// "watch history" / "time elapsed" in sync with the server so
// playback can resume exactly where the user left off.

const libraryEl = document.getElementById("library");
const playerPanel = document.getElementById("player-panel");
const closePlayerBtn = document.getElementById("close-player");
const nowPlayingTitle = document.getElementById("now-playing-title");
const videoPlayer = document.getElementById("video-player");
const audioPlayer = document.getElementById("audio-player");
const resumeBtn = document.getElementById("resume-btn");
const restartBtn = document.getElementById("restart-btn");
const timeElapsedEl = document.getElementById("time-elapsed");
const timeDurationEl = document.getElementById("time-duration");
const progressBarFill = document.getElementById("progress-bar-fill");

let currentMedia = null; // the catalog item currently loaded
let activePlayer = null; // either videoPlayer or audioPlayer
let saveInterval = null; // periodic "save progress" timer
const SAVE_INTERVAL_MS = 5000; // push progress to the server every 5s

init();

async function init() {
  const media = await fetchJSON("/api/media");
  renderLibrary(media);
}

function renderLibrary(mediaList) {
  libraryEl.innerHTML = "";

  mediaList.forEach((item) => {
    const card = document.createElement("div");
    card.className = "media-card";
    card.addEventListener("click", () => openPlayer(item));

    const pct =
      item.progress && item.progress.duration
        ? Math.min(100, (item.progress.timeElapsed / item.progress.duration) * 100)
        : 0;

    card.innerHTML = `
      <div class="media-thumb">
        ${item.thumbnail ? `<img src="${item.thumbnail}" style="width:100%;height:100%;object-fit:cover" />` : (item.type === "audio" ? "🎧" : "🎬")}
      </div>
      <div class="media-card-body">
        <h3>${escapeHtml(item.title)}</h3>
        <div class="media-meta">
          <span>${item.type === "audio" ? "Podcast" : "Video"}</span>
          <span>${item.progress && item.progress.completed ? "Watched" : pct > 0 ? "Resume" : "New"}</span>
        </div>
        <div class="progress-track-mini">
          <div class="progress-track-mini-fill" style="width:${pct}%"></div>
        </div>
      </div>
    `;

    libraryEl.appendChild(card);
  });
}

async function openPlayer(item) {
  currentMedia = item;
  playerPanel.hidden = false;
  nowPlayingTitle.textContent = item.title;

  // Show the right <video>/<audio> element for this media type.
  videoPlayer.hidden = item.type !== "video";
  audioPlayer.hidden = item.type !== "audio";
  activePlayer = item.type === "video" ? videoPlayer : audioPlayer;

  // Reset both players before loading the new source.
  [videoPlayer, audioPlayer].forEach((p) => {
    p.pause();
    p.removeAttribute("src");
    p.load();
  });

  activePlayer.src = item.src;

  // Pull the latest saved progress straight from the server (in case
  // it was updated from another tab/device).
  const progress = await fetchJSON(`/api/progress/${item.id}`);

  activePlayer.addEventListener(
    "loadedmetadata",
    () => {
      updateProgressUI(progress.timeElapsed || 0, activePlayer.duration || 0);
    },
    { once: true }
  );

  bindPlayerEvents();
  playerPanel.scrollIntoView({ behavior: "smooth" });

  resumeBtn.onclick = () => {
    activePlayer.currentTime = progress.timeElapsed || 0;
    activePlayer.play();
  };

  restartBtn.onclick = async () => {
    await fetch(`/api/progress/${item.id}`, { method: "DELETE" });
    activePlayer.currentTime = 0;
    activePlayer.play();
  };
}

function bindPlayerEvents() {
  // Live UI update as playback progresses.
  activePlayer.ontimeupdate = () => {
    updateProgressUI(activePlayer.currentTime, activePlayer.duration || 0);
  };

  // Persist progress periodically while playing (not on every tick,
  // to avoid hammering the server).
  clearInterval(saveInterval);
  saveInterval = setInterval(() => {
    if (!activePlayer.paused) {
      persistProgress();
    }
  }, SAVE_INTERVAL_MS);

  // Also persist immediately on pause and when the media ends.
  activePlayer.onpause = persistProgress;
  activePlayer.onended = persistProgress;
}

function persistProgress() {
  if (!currentMedia || !activePlayer) return;

  const timeElapsed = activePlayer.currentTime;
  const duration = activePlayer.duration || 0;

  // navigator.sendBeacon-style fire-and-forget POST; fetch is fine here
  // since we don't need to block on the response.
  fetch(`/api/progress/${currentMedia.id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ timeElapsed, duration }),
  }).catch((err) => console.error("Failed to save progress", err));
}

function updateProgressUI(timeElapsed, duration) {
  timeElapsedEl.textContent = formatTime(timeElapsed);
  timeDurationEl.textContent = formatTime(duration);
  const pct = duration > 0 ? Math.min(100, (timeElapsed / duration) * 100) : 0;
  progressBarFill.style.width = `${pct}%`;
}

closePlayerBtn.addEventListener("click", async () => {
  persistProgress();
  clearInterval(saveInterval);
  if (activePlayer) activePlayer.pause();
  playerPanel.hidden = true;

  // Refresh the library so the mini progress bars reflect the latest state.
  const media = await fetchJSON("/api/media");
  renderLibrary(media);
});

// Save progress if the user closes/refreshes the tab mid-playback.
window.addEventListener("beforeunload", () => {
  if (currentMedia && activePlayer && !activePlayer.paused) {
    persistProgress();
  }
});

// --- helpers ---------------------------------------------------------------

async function fetchJSON(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`Request to ${url} failed: ${res.status}`);
  return res.json();
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}