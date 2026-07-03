import React, { useState, useEffect, useRef } from "react";

export default function App() {
  const [mediaList, setMediaList] = useState([]);
  const [displayList, setDisplayList] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  
  const mediaRef = useRef(null);
  const syncInterval = useRef(null);
  const API_BASE = "http://127.0.0.1:5000/api";

  useEffect(() => {
    fetchCatalog();
    return () => clearInterval(syncInterval.current);
  }, []);

  useEffect(() => {
    let result = mediaList.filter(item => 
      item.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (filterCategory !== "all") {
      result = result.filter(item => 
        item.category?.toLowerCase() === filterCategory.toLowerCase() ||
        item.type?.toLowerCase() === filterCategory.toLowerCase()
      );
    }
    setDisplayList(result);
  }, [searchQuery, filterCategory, mediaList]);

  const fetchCatalog = async () => {
    try {
      const res = await fetch(`${API_BASE}/media`);
      const data = await res.json();
      setMediaList(data);
      setDisplayList(data);
    } catch (err) {
      console.error("API connection failed:", err);
    }
  };

  const loadMedia = async (item) => {
    if (mediaRef.current) mediaRef.current.pause();
    clearInterval(syncInterval.current);

    try {
      const res = await fetch(`${API_BASE}/progress/${item.id}`);
      const progress = await res.json();
      setActiveItem({ ...item, savedTime: progress.timeElapsed });
    } catch (err) {
      setActiveItem({ ...item, savedTime: 0 });
    }
  };

  const handleMetadataReady = () => {
    if (activeItem?.savedTime && mediaRef.current) {
      mediaRef.current.currentTime = activeItem.savedTime;
    }
    syncInterval.current = setInterval(() => {
      if (mediaRef.current && !mediaRef.current.paused) {
        pushProgressData();
      }
    }, 5000);
  };

  const pushProgressData = async () => {
    if (!mediaRef.current || !activeItem) return;
    const timeElapsed = mediaRef.current.currentTime;
    const duration = mediaRef.current.duration || 0;

    try {
      await fetch(`${API_BASE}/progress/${activeItem.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeElapsed, duration })
      });
    } catch (err) {
      console.warn("Could not save playback state.");
    }
  };

  const handleRestart = async () => {
    if (!activeItem || !mediaRef.current) return;
    try {
      await fetch(`${API_BASE}/progress/${activeItem.id}`, { method: "DELETE" });
    } catch (err) {}
    mediaRef.current.currentTime = 0;
    mediaRef.current.play();
  };

  const closePlayerDeck = () => {
    pushProgressData();
    clearInterval(syncInterval.current);
    if (mediaRef.current) mediaRef.current.pause();
    setActiveItem(null);
    fetchCatalog();
  };

  const uniqueCategories = ["all", "Architecture", "Design", "Engineering", "Video Podcast"];

  return (
    <div className="dashboard-canvas">
      
      {/* Branding Section */}
      <header className="brand-title" style={{ marginBottom: "40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "2.5rem" }}>🎙️</span>
          <div>
            <h1>StreamNexus</h1>
            <p style={{ color: "var(--text-secondary)", margin: "2px 0 0 0", fontSize: "0.95rem" }}>
              Premium Engineering & Interactive Audio Hub
            </p>
          </div>
        </div>
      </header>

      {/* Control Console Dashboard */}
      <section className="premium-widget" style={{ marginBottom: "32px", padding: "20px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <input 
            type="text" 
            placeholder="Search audio tracks, series, or technical indexes..." 
            className="tech-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {uniqueCategories.map((cat) => (
              <button 
                key={cat}
                className={`tech-btn ${filterCategory !== cat ? "outline" : ""}`} 
                onClick={() => setFilterCategory(cat)}
                style={{ padding: "8px 16px", fontSize: "0.85rem" }}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Grid Array List Layout */}
      <main className="stream-grid">
        {displayList.map((item) => {
          const completionPct = item.progress?.duration 
            ? Math.min(100, (item.progress.timeElapsed / item.progress.duration) * 100) 
            : 0;

          return (
            <div key={item.id} className="stream-card" onClick={() => loadMedia(item)}>
              <div className="media-viewport">
                <span className="tech-tag">
                  {item.category?.toUpperCase()}
                </span>
                {item.thumbnail ? (
                  <img src={item.thumbnail} alt="" />
                ) : (
                  <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", fontSize: "2rem", background: "#e5e7eb" }}>🎙️</div>
                )}
              </div>
              <div className="meta-info-panel">
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", fontSize: "0.8rem", marginBottom: "6px" }}>
                  <span>{item.type === "audio" ? "🎧 Audio Track" : "🎥 Video Stream"}</span>
                  <span>{item.durationStr}</span>
                </div>
                <h3>{item.title}</h3>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginTop: "12px" }}>
                  <span style={{ fontWeight: "500", color: item.progress?.completed ? "var(--accent-success)" : completionPct > 0 ? "var(--accent-tech)" : "var(--text-muted)" }}>
                    {item.progress?.completed ? "✓ Listened" : completionPct > 0 ? "⏳ In Progress" : "🟢 Unplayed"}
                  </span>
                  {completionPct > 0 && <span style={{ color: "var(--text-secondary)" }}>{Math.floor(completionPct)}% saved</span>}
                </div>
                {completionPct > 0 && (
                  <div className="tech-progress-bar">
                    <div className="tech-progress-fill" style={{ width: `${completionPct}%` }}></div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </main>

      {/* Interactive Cinematic Player Overlay */}
      {activeItem && (
        <section className="premium-widget" style={{ marginTop: "40px", position: "relative" }}>
          <button style={{ position: "absolute", top: "20px", right: "20px", background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "0.9rem" }} onClick={closePlayerDeck}>✖ Minimize Player</button>
          
          <div style={{ display: "flex", gap: "20px", alignItems: "center", flexWrap: "wrap", marginBottom: "15px" }}>
            {activeItem.thumbnail && activeItem.type === "audio" && (
              <img src={activeItem.thumbnail} alt="" style={{ width: "80px", height: "80px", borderRadius: "12px", objectFit: "cover" }} />
            )}
            <div>
              <span style={{ color: "var(--accent-tech)", fontSize: "0.8rem", fontWeight: "600", letterSpacing: "0.5px" }}>NOW BROADCASTING</span>
              <h2 style={{ fontSize: "1.4rem", fontWeight: "600", margin: "4px 0 0 0" }}>{activeItem.title}</h2>
            </div>
          </div>
          
          <div style={{ width: "100%" }}>
            {activeItem.type === "video" ? (
              <video 
                ref={mediaRef} 
                src={activeItem.src} 
                controls 
                autoPlay
                onLoadedMetadata={handleMetadataReady}
                onPause={pushProgressData}
              />
            ) : (
              <audio 
                ref={mediaRef} 
                src={activeItem.src} 
                controls 
                autoPlay
                style={{ height: "54px" }}
                onLoadedMetadata={handleMetadataReady}
                onPause={pushProgressData}
              />
            )}
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
            <button className="tech-btn" onClick={() => mediaRef.current?.play()}>Resume Stream</button>
            <button className="tech-btn outline" onClick={handleRestart}>Reset Track Progress</button>
          </div>
        </section>
      )}
    </div>
  );
}