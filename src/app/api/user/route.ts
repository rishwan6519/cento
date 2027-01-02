import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import User, { UserRole } from '@/models/User';
import { connectToDatabase } from '@/lib/db';
import ActivityLog from '@/models/ActivityLog';
import AnnouncementPlaylist from '@/models/AnnouncementPlaylist';

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();

    const { 
      username, 
      password, 
      role, 
      controllerId, 
      customerId,
      blockCoding, 
      peopleDetection, 
      platform,
      storeName,
      storeLocation,
      phone,
      email,
      companyName,
      location,
      hasAllStoreAccess,
      assignedStoreId,
      socialCredentials
    } = await req.json();
    
    if (!username?.trim() || !password) {
      return NextResponse.json(
        { success: false, message: 'Username and password are required' },
        { status: 400 }
      );
    }

    const normalizedUsername = username.trim().toLowerCase();

    // Check if user already exists
    const existingUser = await User.findOne({ username: normalizedUsername });
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: 'Username already exists' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      username: normalizedUsername,
      password: hashedPassword,
      role: role || UserRole.User,
      blockCoding: blockCoding || false,
      peopleDetection: peopleDetection || false,
      platform: platform || false,
      storeName: storeName || undefined,
      storeLocation: storeLocation || undefined,
      phone: phone || undefined,
      email: email || undefined,
      companyName: companyName || undefined,
      location: location || undefined,
      controllerId: controllerId ? mongoose.Types.ObjectId.createFromHexString(controllerId) : undefined,
      customerId: customerId ? mongoose.Types.ObjectId.createFromHexString(customerId) : undefined,
      hasAllStoreAccess: hasAllStoreAccess !== undefined ? hasAllStoreAccess : false,
      assignedStoreId: assignedStoreId ? mongoose.Types.ObjectId.createFromHexString(assignedStoreId) : undefined,
      socialCredentials: socialCredentials ? {
        facebookPageId: socialCredentials.facebookPageId?.trim() || undefined,
        facebookPageAccessToken: socialCredentials.facebookPageAccessToken?.trim() || undefined,
        facebookPageName: socialCredentials.facebookPageName?.trim() || undefined,
        instagramBusinessId: socialCredentials.instagramBusinessId?.trim() || undefined,
        instagramUsername: socialCredentials.instagramUsername?.trim() || undefined,
        adAccountId: socialCredentials.adAccountId?.trim() || undefined,
        metaAdsAccessToken: socialCredentials.metaAdsAccessToken?.trim() || undefined,
        metaCurrency: socialCredentials.metaCurrency?.trim()?.toUpperCase() || undefined,
      } : undefined,
    });

    try {
      await newUser.save();
      
      // Log activity
      try {
        await ActivityLog.create({
          userId: controllerId || customerId || newUser._id,
          action: 'CREATE_USER',
          entityType: 'User',
          entityId: newUser._id,
          details: { username: newUser.username, role: newUser.role, storeName: newUser.storeName }
        });
      } catch (logError) {
        console.error('Failed to log create user activity:', logError);
      }
    } catch (saveError: any) {
      if (saveError.code === 11000) {
        const field = Object.keys(saveError.keyPattern)[0];
        return NextResponse.json(
          { success: false, message: `${field} already exists` },
          { status: 400 }
        );
      }
      throw saveError;
    }

    const { password: _, ...userWithoutPassword } = newUser.toObject();
    
    return NextResponse.json(
      { 
        success: true, 
        message: 'User created successfully',
        data: userWithoutPassword 
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json(
      { 
        success: false, 
        message: error instanceof Error ? error.message : 'Error creating user'
      },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    
    const { searchParams } = new URL(req.url);
    const controllerId = searchParams.get("controllerId");

    const query: any = {};
    if (controllerId) {
      query.controllerId = controllerId;
    }
    
    const customerIdParam = searchParams.get("customerId");
    if (customerIdParam) {
      query.customerId = customerIdParam;
    }
    
    const userId = searchParams.get("userId");
    if (userId) {
      query._id = userId;
    }

    const role = searchParams.get("role");
    if (role) {
      query.role = role;
    }

    // Find all users (or match controllerId), exclude password field
    const users = await User.find(query)
      .select("-password")
      .sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      data: users,
      count: users.length
    }, { 
      status: 200 
    });

  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { 
        success: false, 
        message: "Failed to fetch users",
        error: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectToDatabase();
    
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    
    if (!userId) {
      return NextResponse.json(
        { success: false, message: "User ID is required" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { username, password, currentPassword, storeName, storeLocation, phone, email, companyName, location, mediaProvisioning, hasAllStoreAccess, assignedStoreId, provisionedFiles, approvalStatus, defaultAnnouncementFrequency, announcementPlaybackMode, announcementAfterSongsCount, announcementInBetweenCount, socialCredentials } = body;

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    if (password) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, message: "Current password is required to change password" },
          { status: 400 }
        );
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return NextResponse.json(
          { success: false, message: "Incorrect current password" },
          { status: 400 }
        );
      }
      user.password = await bcrypt.hash(password, 10);
    }

    if (username !== undefined) user.username = username;
    if (storeName !== undefined) user.storeName = storeName;
    if (storeLocation !== undefined) user.storeLocation = storeLocation;
    if (phone !== undefined) user.phone = phone;
    if (email !== undefined) user.email = email;
    if (companyName !== undefined) user.companyName = companyName;
    if (location !== undefined) user.location = location;
    if (mediaProvisioning !== undefined) (user as any).mediaProvisioning = mediaProvisioning;
    if (hasAllStoreAccess !== undefined) (user as any).hasAllStoreAccess = hasAllStoreAccess;
    if (assignedStoreId !== undefined) (user as any).assignedStoreId = assignedStoreId ? mongoose.Types.ObjectId.createFromHexString(assignedStoreId) : null;
    if (provisionedFiles !== undefined) (user as any).provisionedFiles = provisionedFiles;
    if (approvalStatus !== undefined) (user as any).approvalStatus = approvalStatus;
    if (socialCredentials !== undefined) {
      const existingSocial = (user as any).socialCredentials || {};
      (user as any).socialCredentials = {
        facebookPageId: socialCredentials?.facebookPageId !== undefined ? (socialCredentials?.facebookPageId?.trim() || undefined) : existingSocial.facebookPageId,
        facebookPageAccessToken: socialCredentials?.facebookPageAccessToken !== undefined ? (socialCredentials?.facebookPageAccessToken?.trim() || undefined) : existingSocial.facebookPageAccessToken,
        facebookPageName: socialCredentials?.facebookPageName !== undefined ? (socialCredentials?.facebookPageName?.trim() || undefined) : existingSocial.facebookPageName,
        instagramBusinessId: socialCredentials?.instagramBusinessId !== undefined ? (socialCredentials?.instagramBusinessId?.trim() || undefined) : existingSocial.instagramBusinessId,
        instagramUsername: socialCredentials?.instagramUsername !== undefined ? (socialCredentials?.instagramUsername?.trim() || undefined) : existingSocial.instagramUsername,
        adAccountId: socialCredentials?.adAccountId !== undefined ? (socialCredentials?.adAccountId?.trim() || undefined) : existingSocial.adAccountId,
        metaAdsAccessToken: socialCredentials?.metaAdsAccessToken !== undefined ? (socialCredentials?.metaAdsAccessToken?.trim() || undefined) : existingSocial.metaAdsAccessToken,
        metaCurrency: socialCredentials?.metaCurrency !== undefined ? (socialCredentials?.metaCurrency?.trim()?.toUpperCase() || undefined) : existingSocial.metaCurrency,
      };
      user.markModified('socialCredentials');
    }
    if (defaultAnnouncementFrequency !== undefined) {
      (user as any).defaultAnnouncementFrequency = defaultAnnouncementFrequency;
      
      // Retroactively update only this user's existing hourly announcement playlists
      const playlists = await AnnouncementPlaylist.find({ userId: user._id, 'schedule.scheduleType': 'hourly' });
      for (const p of playlists) {
        if (p.schedule) {
          p.schedule.frequency = defaultAnnouncementFrequency;
          p.markModified('schedule');
          await p.save();
        }
      }
    }

    if (announcementPlaybackMode !== undefined) {
      if (announcementPlaybackMode !== 'foreground' && announcementPlaybackMode !== 'background') {
        return NextResponse.json(
          { success: false, message: "Invalid announcementPlaybackMode. Must be 'foreground' or 'background'." },
          { status: 400 }
        );
      }
      (user as any).announcementPlaybackMode = announcementPlaybackMode;
    }

    if (announcementAfterSongsCount !== undefined) {
      const parsedAfter = Math.floor(Number(announcementAfterSongsCount));
      if (!Number.isFinite(parsedAfter) || parsedAfter < 1) {
        return NextResponse.json(
          { success: false, message: "announcementAfterSongsCount must be a number greater than or equal to 1." },
          { status: 400 }
        );
      }
      (user as any).announcementAfterSongsCount = parsedAfter;
    }

    if (announcementInBetweenCount !== undefined) {
      const parsedBetween = Math.floor(Number(announcementInBetweenCount));
      if (!Number.isFinite(parsedBetween) || parsedBetween < 1) {
        return NextResponse.json(
          { success: false, message: "announcementInBetweenCount must be a number greater than or equal to 1." },
          { status: 400 }
        );
      }
      (user as any).announcementInBetweenCount = parsedBetween;
    }

    await user.save();

    // Log activity
    try {
      // In a real app we'd get the acting user from auth/token. For now we use the target user ID if acting user isn't passed
      await ActivityLog.create({
        userId: user._id, 
        action: 'UPDATE_USER',
        entityType: 'User',
        entityId: user._id,
        details: { username: user.username, fieldsUpdated: Object.keys(body) }
      });
    } catch (logError) {
      console.error('Failed to log update user activity:', logError);
    }

    const { password: _, ...userWithoutPassword } = user.toObject();
    return NextResponse.json({ success: true, data: userWithoutPassword });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update user" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await connectToDatabase();
    
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    
    if (!userId) {
      return NextResponse.json(
        { success: false, message: "User ID is required" },
        { status: 400 }
      );
    }

    const user = await User.findByIdAndDelete(userId);
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    // Log activity
    try {
      await ActivityLog.create({
        userId: user.controllerId || user.customerId || user._id, // Best effort to guess who deleted it, or self-deleted
        action: 'DELETE_USER',
        entityType: 'User',
        entityId: user._id,
        details: { username: user.username, role: user.role }
      });
    } catch (logError) {
      console.error('Failed to log delete user activity:', logError);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete user" },
      { status: 500 }
    );
  }
}