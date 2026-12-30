"use client";

import React, { useEffect, useState } from "react";
import { Save, Volume2, Radio, Music } from "lucide-react";
import toast from "react-hot-toast";

interface StoreAnnouncementSettingsProps {
  storeUserId: string;
  storeName?: string;
}

export default function StoreAnnouncementSettings({
  storeUserId,
  storeName,
}: StoreAnnouncementSettingsProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<"foreground" | "background">("foreground");
  const [afterSongsCount, setAfterSongsCount] = useState<string>("1");
  const [inBetweenCount, setInBetweenCount] = useState<string>("1");

  useEffect(() => {
    if (!storeUserId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetch(`/api/user?userId=${storeUserId}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          const storeUser = data.data[0];
          setPlaybackMode(
            storeUser.announcementPlaybackMode === "background" ? "background" : "foreground"
          );
          setAfterSongsCount(String(Math.max(1, Number(storeUser.announcementAfterSongsCount) || 1)));
          setInBetweenCount(String(Math.max(1, Number(storeUser.announcementInBetweenCount) || 1)));
        }
      })
      .catch((err) => {
        console.error("Failed to load store announcement settings:", err);
        if (!cancelled) toast.error("Failed to load announcement settings");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeUserId]);

  const handleSave = async () => {
    if (!storeUserId) return;

    const parsedAfterSongs = Math.max(1, Math.floor(Number(afterSongsCount) || 1));
    const parsedInBetween = Math.max(1, Math.floor(Number(inBetweenCount) || 1));

    setAfterSongsCount(String(parsedAfterSongs));
    setInBetweenCount(String(parsedInBetween));
    setSaving(true);

    try {
      const res = await fetch(`/api/user?userId=${storeUserId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          announcementPlaybackMode: playbackMode,
          announcementAfterSongsCount: parsedAfterSongs,
          announcementInBetweenCount: parsedInBetween,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          `Announcement settings updated${storeName ? ` for ${storeName}` : ""}!`
        );
      } else {
        toast.error(data.message || "Failed to save announcement settings");
      }
    } catch (err: any) {
      toast.error(err?.message || "Network error while saving settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500 text-sm">
        Loading announcement settings...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <div className="flex items-start gap-3 mb-6 pb-4 border-b border-gray-100">
        <div className="w-11 h-11 rounded-xl bg-cyan-50 text-[#00BCD4] flex items-center justify-center shrink-0">
          <Volume2 size={22} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Audio Announcement Settings{storeName ? ` — ${storeName}` : ""}
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Choose whether new announcements play over music (Foreground) or after songs finish
            (Background). Existing foreground announcements continue working without interruption.
          </p>
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-bold text-gray-800 mb-3">
          Announcement Playback Mode
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label
            className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              playbackMode === "foreground"
                ? "border-[#FF5722] bg-orange-50/50"
                : "border-gray-200 bg-gray-50/40 hover:border-gray-300"
            }`}
          >
            <input
              type="radio"
              name={`playbackMode-${storeUserId}`}
              value="foreground"
              checked={playbackMode === "foreground"}
              onChange={() => setPlaybackMode("foreground")}
              className="mt-1 accent-[#FF5722]"
            />
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                <Radio size={15} className="text-[#FF5722]" />
                Foreground
              </div>
              <p className="text-xs text-gray-600 mt-1">
                Announcement plays while music is playing (music volume decreases). Create form
                shows Frequency (minutes).
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
              playbackMode === "background"
                ? "border-[#00BCD4] bg-cyan-50/50"
                : "border-gray-200 bg-gray-50/40 hover:border-gray-300"
            }`}
          >
            <input
              type="radio"
              name={`playbackMode-${storeUserId}`}
              value="background"
              checked={playbackMode === "background"}
              onChange={() => setPlaybackMode("background")}
              className="mt-1 accent-[#00BCD4]"
            />
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                <Music size={15} className="text-[#00BCD4]" />
                Background
              </div>
              <p className="text-xs text-gray-600 mt-1">
                Full music tracks finish playing first, then announcements play in order using the
                counts below.
              </p>
            </div>
          </label>
        </div>
      </div>

      {playbackMode === "background" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-5 rounded-xl bg-cyan-50/40 border border-cyan-100 mb-6">
          <div>
            <label className="block text-sm font-bold text-gray-800 mb-1">
              After Songs Count (afterSongsCount)
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Play announcements after this many full songs finish (default: 1).
            </p>
            <input
              type="number"
              min={1}
              step={1}
              value={afterSongsCount}
              onChange={(e) => setAfterSongsCount(e.target.value)}
              className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-800 mb-1">
              In-Between Count (inBetweenCount)
            </label>
            <p className="text-xs text-gray-500 mb-2">
              Number of announcement plays each break (repeats if fewer files, cycles if more;
              default: 1).
            </p>
            <input
              type="number"
              min={1}
              step={1}
              value={inBetweenCount}
              onChange={(e) => setInBetweenCount(e.target.value)}
              className="w-full px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]"
            />
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#FF5722] hover:bg-[#F4511E] text-white text-sm font-bold rounded-xl shadow-md shadow-[#FF5722]/20 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Save size={16} />
          {saving ? "Saving..." : "Save Announcement Settings"}
        </button>
      </div>
    </div>
  );
}
