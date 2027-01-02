import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Device from '@/models/Device';
import '@/models/DeviceTypes';
import AssignedDevice from '@/models/AssignDevice';
import OnboardedDevice from '@/models/OnboardedDevice';
import ConnectedAnnouncement from '@/models/AnnouncementConnection';
import DevicePlaylist from '@/models/ConectPlaylist';
import AnnouncementPlaylist from '@/models/AnnouncementPlaylist';
import User from '@/models/User';
import mongoose from 'mongoose';

export const dynamic = 'force-dynamic';

const normalizeDateToYYYYMMDD = (dateVal: any): string | null => {
  if (!dateVal) return null;
  let dateStr = dateVal instanceof Date ? dateVal.toISOString().slice(0, 10) : String(dateVal).trim();
  if (dateStr.includes('T')) dateStr = dateStr.split('T')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const parts = dateStr.split(/[-/]/);
  if (parts.length === 3) {
    if (parts[0].length === 2 && parts[2].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    if (parts[0].length === 4 && parts[2].length === 2) {
      return `${parts[0]}-${parts[1]}-${parts[2]}`;
    }
  }
  return dateStr;
};

const normalizeTimeToHHMM = (timeStr?: string | null): string | null => {
  if (!timeStr) return null;
  const trimmed = String(timeStr).trim();
  if (!trimmed) return null;
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed.slice(0, 5);
  return trimmed;
};

const parseTimeToMinutes = (timeStr: string): number | null => {
  const parts = timeStr.split(':');
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 24 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

const formatMinutesToHHMM = (totalMinutes: number): string => {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const isDayMatching = (daysOfWeek: any, todayWeekDay: string): boolean => {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) return true;
  const shortDays: Record<string, string> = {
    sunday: 'sun',
    monday: 'mon',
    tuesday: 'tue',
    wednesday: 'wed',
    thursday: 'thu',
    friday: 'fri',
    saturday: 'sat',
  };
  const todayLower = todayWeekDay.toLowerCase();
  const todayShort = shortDays[todayLower] || '';
  return daysOfWeek.some((day: any) => {
    const dLower = String(day || '').trim().toLowerCase();
    return dLower === todayLower || dLower === todayShort || todayLower.startsWith(dLower);
  });
};

const resolveAudioUrl = (rawPath: string): string => {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://iot.centelon.com${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
};

const getSafeTimeZone = (tz?: string): string => {
  const candidate = tz || 'Australia/Melbourne';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'Australia/Melbourne';
  }
};

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const serialNumber = req.nextUrl.searchParams.get('serialNumber')?.trim();
    if (!serialNumber) {
      return NextResponse.json(
        { success: false, error: 'Serial number is required' },
        { status: 400 }
      );
    }

    // 1. Find device and verify it is an audio device
    const device: any = await Device.findOne({ serialNumber }).populate('typeId');
    if (!device) {
      return NextResponse.json(
        { success: false, error: 'Device not found with this serial number' },
        { status: 404 }
      );
    }

    const deviceTypeVal = String(device.typeId?.type || '').toLowerCase();
    if (deviceTypeVal === 'video') {
      return NextResponse.json(
        { success: false, error: 'Background announcement playlist API is only supported for audio devices' },
        { status: 400 }
      );
    }

    // Update heartbeat
    device.lastConnection = new Date();
    device.status = 'active';
    await device.save();

    // 2. Resolve owning store User
    let storeUser: any = null;
    const activeAssignment: any = await AssignedDevice.findOne({
      deviceId: device._id,
      status: 'active',
    }).sort({ updatedAt: -1 });

    if (activeAssignment?.userId) {
      storeUser = await User.findById(activeAssignment.userId).select(
        'announcementPlaybackMode announcementAfterSongsCount announcementInBetweenCount storeName updatedAt'
      );
    }

    if (!storeUser) {
      const onboarding: any = await OnboardedDevice.findOne({ deviceId: device._id }).sort({ updatedAt: -1 });
      if (onboarding?.userId) {
        storeUser = await User.findById(onboarding.userId).select(
          'announcementPlaybackMode announcementAfterSongsCount announcementInBetweenCount storeName updatedAt'
        );
      }
    }

    const mode: 'foreground' | 'background' =
      storeUser?.announcementPlaybackMode === 'background' ? 'background' : 'foreground';
    const afterSongsCount = Math.max(1, Math.floor(Number(storeUser?.announcementAfterSongsCount) || 1));
    const inBetweenCount = Math.max(1, Math.floor(Number(storeUser?.announcementInBetweenCount) || 1));

    // 3. Resolve store timezone from StoreConfig if available (fallback to Australia/Melbourne)
    let storeTimeZone: string | undefined;
    const storeLookupIds = [device.storeId, storeUser?._id?.toString()].filter(Boolean);
    const StoreConfigModel = mongoose.models.StoreConfig;
    if (storeLookupIds.length > 0 && StoreConfigModel) {
      const cfg: any = await StoreConfigModel.findOne({ storeId: { $in: storeLookupIds } }).select('timeZone').lean();
      if (cfg?.timeZone) storeTimeZone = cfg.timeZone;
    }
    const timeZone = getSafeTimeZone(storeTimeZone);

    const now = new Date();
    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const currentTimeFull = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);
    const currentTimeShort = currentTimeFull.slice(0, 5);
    const todayWeekDay = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
    }).format(now).toLowerCase();

    // 4. Gather all connected announcement playlist IDs
    const [connections, devicePlaylists] = await Promise.all([
      ConnectedAnnouncement.find({ deviceId: device._id }, 'announcementPlaylistIds').lean(),
      DevicePlaylist.find({ deviceId: device._id }, 'announcementPlaylistIds').lean(),
    ]);

    const idSet = new Set<string>();
    for (const c of [...connections, ...devicePlaylists] as any[]) {
      for (const pid of c.announcementPlaylistIds || []) {
        if (pid && mongoose.Types.ObjectId.isValid(pid.toString())) {
          idSet.add(pid.toString());
        }
      }
    }

    const userUpdatedMs = storeUser?.updatedAt ? new Date(storeUser.updatedAt).getTime() : 0;

    if (idSet.size === 0) {
      return NextResponse.json({
        success: true,
        serialNumber,
        mode,
        afterSongsCount,
        inBetweenCount,
        versionId: `${mode}_${afterSongsCount}_${inBetweenCount}_${userUpdatedMs}`,
        timeZone,
        serverDate: todayStr,
        serverTime: currentTimeFull,
        schedules: [],
      });
    }

    // 5. Fetch active BACKGROUND announcement playlists only (keeps old foreground API untouched)
    const playlists: any[] = await AnnouncementPlaylist.find({
      _id: { $in: Array.from(idSet).map((id) => new mongoose.Types.ObjectId(id)) },
      status: 'active',
      playbackMode: 'background',
    })
      .sort({ 'schedule.startTime': 1 })
      .lean();

    let maxUpdatedMs = userUpdatedMs;
    const rawWindows: any[] = [];

    for (const playlist of playlists) {
      const pUpdated = playlist.updatedAt ? new Date(playlist.updatedAt).getTime() : 0;
      if (pUpdated > maxUpdatedMs) maxUpdatedMs = pUpdated;

      const schedule = playlist.schedule || {};
      const normStart = normalizeDateToYYYYMMDD(schedule.startDate);
      const normEnd = normalizeDateToYYYYMMDD(schedule.endDate);

      if (normStart && todayStr < normStart) continue;
      if (normEnd && todayStr > normEnd) continue;
      if (!isDayMatching(schedule.daysOfWeek, todayWeekDay)) continue;

      const startTime = normalizeTimeToHHMM(schedule.startTime);
      const endTime = normalizeTimeToHHMM(schedule.endTime);

      const startMin = startTime ? parseTimeToMinutes(startTime) : 0;
      const endMin = endTime ? parseTimeToMinutes(endTime) : 24 * 60;
      if (startMin === null || endMin === null || endMin <= startMin) continue;

      const formattedAnnouncements = (playlist.announcements || [])
        .filter((ann: any) => Boolean(ann?.file))
        .sort((a: any, b: any) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map((ann: any, index: number) => {
          const resolvedPath = resolveAudioUrl(ann.file);
          const fallbackName = resolvedPath.split('/').pop()?.split('?')[0] || `Announcement ${index + 1}`;
          return {
            displayOrder: ann.displayOrder ?? index + 1,
            name: ann.name || fallbackName,
            path: resolvedPath,
            maxVolume: typeof ann.maxVolume === 'number' ? ann.maxVolume : 100,
            delay: typeof ann.delay === 'number' ? ann.delay : 0,
            sourcePlaylistId: playlist._id.toString(),
            sourcePlaylistName: playlist.name,
          };
        });

      if (formattedAnnouncements.length === 0) continue;

      rawWindows.push({
        playlistId: playlist._id.toString(),
        name: playlist.name,
        type: playlist.type || 'announcement',
        startMin,
        endMin,
        startDate: normStart,
        endDate: normEnd,
        daysOfWeek: Array.isArray(schedule.daysOfWeek) ? schedule.daysOfWeek : [],
        announcements: formattedAnnouncements,
      });
    }

    // Split overlapping time windows into non-overlapping slots and merge announcements during overlaps
    // Example: A (09:00-12:00) + B (10:00-12:00) => 09:00-10:00 (A), 10:00-12:00 (A + B)
    const nowMinutes = parseTimeToMinutes(currentTimeShort) ?? 0;
    const boundarySet = new Set<number>();
    for (const w of rawWindows) {
      boundarySet.add(w.startMin);
      boundarySet.add(w.endMin);
    }
    const sortedBoundaries = Array.from(boundarySet).sort((a, b) => a - b);

    const splitSlots: any[] = [];
    for (let i = 0; i < sortedBoundaries.length - 1; i++) {
      const slotStart = sortedBoundaries[i];
      const slotEnd = sortedBoundaries[i + 1];
      if (slotEnd <= slotStart) continue;

      const matching = rawWindows.filter((w) => w.startMin <= slotStart && w.endMin >= slotEnd);
      if (matching.length === 0) continue;

      const mergedAnnouncements: any[] = [];
      let order = 1;
      for (const m of matching) {
        for (const ann of m.announcements) {
          mergedAnnouncements.push({
            ...ann,
            displayOrder: order++,
          });
        }
      }

      const playlistIds = matching.map((m) => m.playlistId);
      const playlistNames = matching.map((m) => m.name);
      const matchKey = [...playlistIds].sort().join(',');

      splitSlots.push({
        _matchKey: matchKey,
        _startMin: slotStart,
        _endMin: slotEnd,
        playlistId: matching.length === 1 ? matching[0].playlistId : playlistIds.join('_'),
        playlistIds,
        name: playlistNames.join(' + '),
        names: playlistNames,
        isCombined: matching.length > 1,
        type: matching.length === 1 ? matching[0].type : 'combined',
        startTime: formatMinutesToHHMM(slotStart),
        endTime: formatMinutesToHHMM(slotEnd),
        isActiveNow: nowMinutes >= slotStart && nowMinutes < slotEnd,
        announcements: mergedAnnouncements,
      });
    }

    // Merge consecutive slots with identical active playlist sets
    const schedules: any[] = [];
    for (const slot of splitSlots) {
      const prev = schedules[schedules.length - 1];
      if (prev && prev._matchKey === slot._matchKey && prev._endMin === slot._startMin) {
        prev._endMin = slot._endMin;
        prev.endTime = slot.endTime;
        prev.isActiveNow = nowMinutes >= prev._startMin && nowMinutes < prev._endMin;
      } else {
        schedules.push(slot);
      }
    }

    const cleanSchedules = schedules.map(({ _matchKey, _startMin, _endMin, ...rest }) => rest);

    const versionId = `${mode}_${afterSongsCount}_${inBetweenCount}_${maxUpdatedMs}`;

    return NextResponse.json(
      {
        success: true,
        serialNumber,
        mode,
        afterSongsCount,
        inBetweenCount,
        versionId,
        timeZone,
        serverDate: todayStr,
        serverTime: currentTimeFull,
        schedules: cleanSchedules,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[ERROR] GET /api/announcement/background-playlist:', message);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch background announcement playlist', details: message },
      { status: 500 }
    );
  }
}
