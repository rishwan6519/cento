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
    const schedules: any[] = [];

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

      let isActiveNow = false;
      if (!startTime && !endTime) {
        isActiveNow = true;
      } else if (startTime && !endTime) {
        isActiveNow = currentTimeShort >= startTime;
      } else if (!startTime && endTime) {
        isActiveNow = currentTimeShort < endTime;
      } else if (startTime && endTime) {
        isActiveNow = currentTimeShort >= startTime && currentTimeShort < endTime;
      }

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
          };
        });

      if (formattedAnnouncements.length === 0) continue;

      schedules.push({
        playlistId: playlist._id.toString(),
        name: playlist.name,
        type: playlist.type || 'announcement',
        startTime,
        endTime,
        startDate: normStart,
        endDate: normEnd,
        daysOfWeek: Array.isArray(schedule.daysOfWeek) ? schedule.daysOfWeek : [],
        isActiveNow,
        announcements: formattedAnnouncements,
      });
    }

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
        schedules,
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
