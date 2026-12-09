import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import DevicePlaylist from '@/models/ConectPlaylist';
import MediaGroup from '@/models/MediaGroups';
import PlaylistConfig from "@/models/PlaylistConfig";
import AnnouncementPlaylist from '@/models/AnnouncementPlaylist';
import DeviceAnnouncementConnection from '@/models/AnnouncementConnection';
import "@/models/Device";
import "@/models/User";
import mongoose from 'mongoose';
const { ObjectId } = mongoose.Types;
import { isTimeOverlapping } from '@/lib/conflictCheck';





import ActivityLog from '@/models/ActivityLog';

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const body = await req.json();
    const { deviceId, playlistIds, userId, priorities = {} } = body;

    if (!deviceId || !playlistIds || playlistIds.length === 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // 1. Check for Quick Playlist (Media Group) conflict first
    const deviceObjectId = new mongoose.Types.ObjectId(deviceId);
    const existingQuick = await MediaGroup.findOne({ deviceIds: deviceObjectId });
    if (existingQuick) {
      return NextResponse.json({
        error: `Conflict: This device is already assigned to the Quick Playlist group "${existingQuick.name}". Please disconnect it there first.`,
        conflict: true,
        conflictType: 'quick'
      }, { status: 409 });
    }

    // 3. Check for existing regular playlist record (Previous logic)
    const existing = await DevicePlaylist.findOne({ deviceId });

    if (existing) {
      // Check if a DIFFERENT user already has playlists on this device — BLOCK only if they have active playlists
      if (existing.userId && existing.userId.toString() !== userId && existing.playlistIds && existing.playlistIds.length > 0) {
        return NextResponse.json({
          error: 'Conflict: Another user already has a regular playlist connected to this device. Please disconnect it first.',
          conflict: true,
          conflictType: 'regular'
        }, { status: 409 });
      }

      // If different user but empty playlists, or same user: update/reassign
      const updatedPlaylistIds = Array.from(new Set([...(existing.playlistIds || []), ...playlistIds]));
      existing.playlistIds = updatedPlaylistIds;
      existing.userId = userId; // Update user just in case it was an empty remnant from another user
      existing.updatedAt = new Date();
      if (!existing.priorities) existing.priorities = new Map();
      Object.entries(priorities).forEach(([pid, prio]) => {
         existing.priorities.set(pid, prio as number);
      });
      await existing.save();

      // Update PlaylistConfig
      for (const [pid, prio] of Object.entries(priorities)) {
        await PlaylistConfig.findByIdAndUpdate(pid, { priority: prio as number }, { new: true });
      }

      // Log activity
      if (userId) {
        await ActivityLog.create({
          userId,
          action: 'ASSIGN_PLAYLIST',
          entityType: 'Device',
          entityId: deviceId,
          details: { playlistIds }
        });
      }

      return NextResponse.json(existing);
    } else {
      // No record, create new
      const newDevicePlaylist = await DevicePlaylist.create({
        deviceId,
        playlistIds,
        priorities,
        userId,
        updatedAt: new Date()
      });

      // Update PlaylistConfig
      for (const [pid, prio] of Object.entries(priorities)) {
        await PlaylistConfig.findByIdAndUpdate(pid, { priority: prio as number }, { new: true });
      }

      // Log activity
      if (userId) {
        await ActivityLog.create({
          userId,
          action: 'ASSIGN_PLAYLIST',
          entityType: 'Device',
          entityId: deviceId,
          details: { playlistIds }
        });
      }

      return NextResponse.json(newDevicePlaylist);
    }
  } catch (error) {
    console.error('Error saving playlists for device:', error);
    return NextResponse.json({ error: 'Failed to connect playlists' }, { status: 500 });
  }
}


interface Playlist {
  _id: string;
  name?: string;
  startTime?: string;
  endTime?: string;
}
interface IDevicePlaylist {
  deviceId: string;
  playlistIds: Playlist[];
}

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(req.url);
    const userId = url.searchParams.get('userId');
    const playlistId = url.searchParams.get('playlistId');

    if (playlistId) {
      const connections = await DevicePlaylist.find({
        $or: [
          { playlistIds: playlistId },
          { announcementPlaylistIds: playlistId }
        ]
      }).select('deviceId');
      const devIds = connections.map(c => c.deviceId?.toString()).filter(Boolean);
      return NextResponse.json({ success: true, deviceIds: devIds });
    }

    const query: any = {
      'playlistIds.0': { $exists: true }
    };
    if (userId) {
      query.userId = userId;
    }

    const devicePlaylists: IDevicePlaylist[] = await DevicePlaylist.find(query)
      .populate("playlistIds")
      .select("-__v -createdAt -updatedAt");
      console.log('devicePlaylists', devicePlaylists);

    const playlistMap = new Map();

    devicePlaylists.forEach(dp => {
      const deviceIdString = dp.deviceId.toString();

      dp.playlistIds.forEach((playlist: Playlist) => {
        const playlistId = playlist._id.toString();

        if (!playlistMap.has(playlistId)) {
          playlistMap.set(playlistId, {
            playlistData: playlist,
            deviceIds: []
          });
        }

        const entry = playlistMap.get(playlistId);
        if (!entry.deviceIds.includes(deviceIdString)) {
          entry.deviceIds.push(deviceIdString);
        }
      });
    });

    const result = Array.from(playlistMap.values());
    console.log('Resulting playlists:', result);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching device playlists:', error);
    return NextResponse.json({ error: 'Failed to fetch device playlists' }, { status: 500 });
  }
}
export async function DELETE(req: NextRequest) {
  try {
    await connectToDatabase();
    
    const url = new URL(req.url);
    const deviceId = url.searchParams.get('deviceId');
    const playlistId = url.searchParams.get('playlistId');

    if (!deviceId) {
      return NextResponse.json({ error: 'Device ID is required' }, { status: 400 });
    }

    if (!playlistId) {
      return NextResponse.json({ error: 'Playlist ID is required for disconnection' }, { status: 400 });
    }

    // Cast to ObjectId so Mongoose $pull matches correctly
    let deviceObjId: mongoose.Types.ObjectId;
    let playlistObjId: mongoose.Types.ObjectId;
    try {
      deviceObjId = new ObjectId(deviceId);
      playlistObjId = new ObjectId(playlistId);
    } catch {
      return NextResponse.json({ error: 'Invalid ID format' }, { status: 400 });
    }

    // Try removing from regular playlistIds
    const result = await DevicePlaylist.updateOne(
      { deviceId: deviceObjId },
      { $pull: { playlistIds: playlistObjId } }
    );

    // Also try removing from announcementPlaylistIds
    const annResult = await DevicePlaylist.updateOne(
      { deviceId: deviceObjId },
      { $pull: { announcementPlaylistIds: playlistObjId } }
    );

    if (result.modifiedCount === 0 && annResult.modifiedCount === 0) {
      // Fallback: try string-based match in case data was stored as string
      const strResult = await DevicePlaylist.updateOne(
        { deviceId: deviceId },
        { $pull: { playlistIds: playlistId as any, announcementPlaylistIds: playlistId as any } }
      );
      if (strResult.modifiedCount === 0) {
        return NextResponse.json({ error: 'Device or playlist not found' }, { status: 404 });
      }
    }

    return NextResponse.json({ success: true, message: "Playlist disconnected successfully" });
  } catch (error) {
    console.error('Error removing device playlist:', error);
    return NextResponse.json({ error: 'Failed to disconnect playlist' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await connectToDatabase();
    
    const body = await req.json();
    const { deviceId, playlistId, priority } = body;
    
    if (!deviceId || !playlistId || priority === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existing = await DevicePlaylist.findOne({ deviceId });
    
    if (!existing) {
      return NextResponse.json({ error: 'Device connection not found' }, { status: 404 });
    }

    if (!existing.priorities) {
      existing.priorities = new Map();
    }
    
    existing.priorities.set(playlistId, priority);
    
    await existing.save();

    await PlaylistConfig.findByIdAndUpdate(playlistId, { priority }, { new: true });

    return NextResponse.json({ success: true, message: "Priority updated successfully" });
  } catch (error) {
    console.error('Error updating priority:', error);
    return NextResponse.json({ error: 'Failed to update priority' }, { status: 500 });
  }
}


