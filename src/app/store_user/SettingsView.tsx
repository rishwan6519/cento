"use client";
import React, { useState, useEffect } from "react";
import { FaCog, FaSave } from "react-icons/fa";

export default function SettingsView() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState("");
  const [frequency, setFrequency] = useState(1);
  const [playbackMode, setPlaybackMode] = useState<"foreground" | "background">("foreground");
  const [afterSongsCount, setAfterSongsCount] = useState<string>("1");
  const [inBetweenCount, setInBetweenCount] = useState<string>("1");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const uid = typeof window !== "undefined" ? localStorage.getItem("userId") ?? "" : "";
    setUserId(uid);
    if (!uid) { setLoading(false); return; }
    
    fetch(`/api/user?userId=${uid}`)
      .then(r => r.json())
      .then(data => {
        if (data.success && data.data?.length > 0) {
          const user = data.data[0];
          setFrequency(user.defaultAnnouncementFrequency || 1);
          setPlaybackMode(user.announcementPlaybackMode === "background" ? "background" : "foreground");
          setAfterSongsCount(String(Math.max(1, Number(user.announcementAfterSongsCount) || 1)));
          setInBetweenCount(String(Math.max(1, Number(user.announcementInBetweenCount) || 1)));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!userId) return;
    setSaving(true);
    setMessage("");
    try {
      const parsedAfterSongs = Math.max(1, Math.floor(Number(afterSongsCount) || 1));
      const parsedInBetween = Math.max(1, Math.floor(Number(inBetweenCount) || 1));
      setAfterSongsCount(String(parsedAfterSongs));
      setInBetweenCount(String(parsedInBetween));

      const res = await fetch(`/api/user?userId=${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultAnnouncementFrequency: frequency,
          announcementPlaybackMode: playbackMode,
          announcementAfterSongsCount: parsedAfterSongs,
          announcementInBetweenCount: parsedInBetween,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage("Settings saved successfully!");
      } else {
        setMessage("Failed to save settings.");
      }
    } catch (err) {
      setMessage("An error occurred while saving.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{padding:40,textAlign:'center',color:'#A4B6B9'}}>Loading settings…</div>;

  return (
    <div className="su-settings-view">
      <h1 className="su-settings-title">Store Settings</h1>
      <p className="su-settings-subtitle">Manage preferences and defaults for your store devices</p>

      <div className="su-settings-card">
        <div className="su-settings-card-header">
          <div className="su-settings-icon-box">
            <FaCog size={18} />
          </div>
          <h3>Announcement Preferences</h3>
        </div>
        
        <div className="su-settings-form-group">
          <label>Announcement Playback Mode</label>
          <p className="su-settings-help">
            Foreground plays announcements while lowering music volume. Background waits until full songs finish playing first.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginTop: 6 }}>
            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "14px 16px",
                borderRadius: 12,
                cursor: "pointer",
                border: playbackMode === "foreground" ? "2px solid #F05A28" : "1px solid #D6E2E4",
                background: playbackMode === "foreground" ? "#FFF7F4" : "#F8FAFB",
              }}
            >
              <input
                type="radio"
                name="storePlaybackMode"
                value="foreground"
                checked={playbackMode === "foreground"}
                onChange={() => setPlaybackMode("foreground")}
                style={{ marginTop: 3, accentColor: "#F05A28" }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "#0E3B43" }}>Foreground</div>
                <div style={{ fontSize: "0.78rem", color: "#64848D", marginTop: 2 }}>
                  Music volume decreases while announcement plays. Frequency (minutes) is shown when creating announcements.
                </div>
              </div>
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "14px 16px",
                borderRadius: 12,
                cursor: "pointer",
                border: playbackMode === "background" ? "2px solid #11B5BB" : "1px solid #D6E2E4",
                background: playbackMode === "background" ? "#EBF9FB" : "#F8FAFB",
              }}
            >
              <input
                type="radio"
                name="storePlaybackMode"
                value="background"
                checked={playbackMode === "background"}
                onChange={() => setPlaybackMode("background")}
                style={{ marginTop: 3, accentColor: "#11B5BB" }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", color: "#0E3B43" }}>Background</div>
                <div style={{ fontSize: "0.78rem", color: "#64848D", marginTop: 2 }}>
                  Full music tracks play first, then announcements play in order using the counts below.
                </div>
              </div>
            </label>
          </div>
        </div>

        {playbackMode === "background" ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 18,
              padding: 18,
              borderRadius: 12,
              background: "#F0FAFB",
              border: "1px solid #CBECEF",
              marginBottom: 24,
            }}
          >
            <div className="su-settings-form-group" style={{ marginBottom: 0 }}>
              <label>After Songs Count (afterSongsCount)</label>
              <p className="su-settings-help">Play announcements after this many full songs finish (default: 1).</p>
              <input
                type="number"
                min="1"
                step="1"
                value={afterSongsCount}
                onChange={(e) => setAfterSongsCount(e.target.value)}
                className="su-settings-input"
                style={{ background: "#fff" }}
              />
            </div>

            <div className="su-settings-form-group" style={{ marginBottom: 0 }}>
              <label>In-Between Count (inBetweenCount)</label>
              <p className="su-settings-help">Number of announcement plays each break (repeats if fewer files; default: 1).</p>
              <input
                type="number"
                min="1"
                step="1"
                value={inBetweenCount}
                onChange={(e) => setInBetweenCount(e.target.value)}
                className="su-settings-input"
                style={{ background: "#fff" }}
              />
            </div>
          </div>
        ) : (
          <div className="su-settings-form-group">
            <label>Default Announcement Frequency (Minutes)</label>
            <p className="su-settings-help">This is the default frequency used when scheduling announcements for devices in this store. The platform default is 1 minute.</p>
            <input 
              type="number" 
              min="1" 
              max="1440"
              value={frequency} 
              onChange={(e) => setFrequency(parseInt(e.target.value) || 1)} 
              className="su-settings-input"
            />
          </div>
        )}

        {message && (
          <div className={`su-settings-msg ${message.includes("success") ? "success" : "error"}`}>
            {message}
          </div>
        )}

        <button className="su-settings-save-btn" onClick={handleSave} disabled={saving}>
          <FaSave /> {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>

      <style>{`
        .su-settings-view { display: flex; flex-direction: column; gap: 24px; padding-bottom: 40px; max-width: 800px; }
        .su-settings-title { font-size: 1.5rem; font-weight: 700; color: #0E3B43; margin: 0; }
        .su-settings-subtitle { font-size: 0.88rem; color: #64848D; margin: 0; }

        .su-settings-card { background: #fff; border-radius: 16px; padding: 32px; border: 1px solid #EAEFEF; box-shadow: 0 4px 12px rgba(0,0,0,0.02); }
        .su-settings-card-header { display: flex; align-items: center; gap: 14px; margin-bottom: 24px; }
        .su-settings-card-header h3 { font-size: 1.1rem; font-weight: 700; color: #0E3B43; margin: 0; }
        
        .su-settings-icon-box { 
          width: 40px; height: 40px; border-radius: 10px; display: flex; 
          align-items: center; justify-content: center; 
          background: #EBF9FB; color: #11B5BB;
        }

        .su-settings-form-group { display: flex; flex-direction: column; gap: 8px; margin-bottom: 24px; }
        .su-settings-form-group label { font-size: 0.95rem; font-weight: 600; color: #162B30; }
        .su-settings-help { font-size: 0.8rem; color: #64848D; margin: 0 0 4px 0; }
        
        .su-settings-input {
          width: 100%; max-width: 300px; padding: 12px 16px;
          border: 1px solid #EAEFEF; border-radius: 10px;
          font-size: 1rem; outline: none; transition: border-color 0.2s;
          background: #F8FAFB;
        }
        .su-settings-input:focus { border-color: #11B5BB; background: #fff; }

        .su-settings-msg { padding: 12px 16px; border-radius: 8px; margin-bottom: 20px; font-size: 0.85rem; font-weight: 500; }
        .su-settings-msg.success { background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; }
        .su-settings-msg.error { background: #FEF2F2; color: #991B1B; border: 1px solid #FECACA; }

        .su-settings-save-btn { 
          display: flex; align-items: center; gap: 8px; width: fit-content;
          padding: 12px 32px; background: #F05A28; color: #fff; border: none; 
          border-radius: 10px; font-weight: 700; font-size: 0.9rem; cursor: pointer;
          transition: all 0.2s ease;
        }
        .su-settings-save-btn:hover:not(:disabled) { background: #DC4B1D; transform: translateY(-1px); }
        .su-settings-save-btn:disabled { opacity: 0.6; cursor: not-allowed; }
      `}</style>
    </div>
  );
}
