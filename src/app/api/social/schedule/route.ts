import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import Offer from '@/models/Offer';
import { existsSync } from 'fs';
import { join } from 'path';
import { runFfmpegCommand } from '@/lib/videoRenderer/ffmpegEngine';
import MediaItemModel from '@/models/MediaItems';
import VideoTemplate from '@/models/VideoTemplate';
import User from '@/models/User';
import { generateUniqueOfferId } from '@/lib/generateOfferId';
import { formatMetaError, syncOfferMetaPost } from '@/lib/meta/metaGraph';

export const dynamic = 'force-dynamic';

function calculateScheduleTiming(startDateInput?: string | Date, explicitScheduledAt?: string | Date) {
  const now = new Date();

  // If caller provided explicit scheduledAt and no startDate
  if (explicitScheduledAt && !startDateInput) {
    const customDate = new Date(explicitScheduledAt);
    if (!isNaN(customDate.getTime())) {
      const isPast = customDate.getTime() <= now.getTime();
      return {
        scheduledAt: isPast ? now : customDate,
        publishMode: isPast ? ('now' as const) : ('schedule' as const),
        status: isPast ? ('published' as const) : ('scheduled' as const),
        isInstant: isPast,
        reason: isPast ? 'Custom schedule time has already passed; published instantly' : 'Scheduled at custom time',
      };
    }
  }

  if (!startDateInput) {
    return {
      scheduledAt: now,
      publishMode: 'now' as const,
      status: 'published' as const,
      isInstant: true,
      reason: 'No startDate supplied; scheduled instantly',
    };
  }

  let start: Date;
  if (typeof startDateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startDateInput.trim())) {
    const [y, m, d] = startDateInput.trim().split('-').map(Number);
    start = new Date(y, m - 1, d, 0, 0, 0);
  } else {
    start = new Date(startDateInput);
  }

  if (isNaN(start.getTime())) {
    return {
      scheduledAt: now,
      publishMode: 'now' as const,
      status: 'published' as const,
      isInstant: true,
      reason: 'Invalid startDate; scheduled instantly',
    };
  }

  // Calculate day before startDate at 18:00 (6:00 PM)
  const prevDate6PM = new Date(start);
  prevDate6PM.setDate(prevDate6PM.getDate() - 1);
  prevDate6PM.setHours(18, 0, 0, 0);

  const isPastOrDue = prevDate6PM.getTime() <= now.getTime();

  if (isPastOrDue) {
    return {
      scheduledAt: now,
      publishMode: 'now' as const,
      status: 'published' as const,
      isInstant: true,
      targetTime: prevDate6PM.toISOString(),
      reason: `Previous day 6:00 PM (${prevDate6PM.toISOString()}) has already elapsed; scheduled instantly`,
    };
  } else {
    return {
      scheduledAt: prevDate6PM,
      publishMode: 'schedule' as const,
      status: 'scheduled' as const,
      isInstant: false,
      targetTime: prevDate6PM.toISOString(),
      reason: `Scheduled for previous day at 6:00 PM (${prevDate6PM.toISOString()})`,
    };
  }
}

function formatSocialMessage(caption?: string, hashtags?: string[] | string): string {
  let text = (caption || '').trim();
  if (Array.isArray(hashtags) && hashtags.length > 0) {
    const tags = hashtags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ');
    text = text ? `${text}\n\n${tags}` : tags;
  } else if (typeof hashtags === 'string' && hashtags.trim()) {
    text = text ? `${text}\n\n${hashtags.trim()}` : hashtags.trim();
  }
  return text;
}

// Helper to auto-resolve Page Access Token if a User Token was provided
async function resolvePageToken(pageId: string, token: string): Promise<string> {
  try {
    const res = await fetch(`https://graph.facebook.com/v20.0/${pageId}?fields=access_token&access_token=${token}`);
    const data = await res.json();
    if (data.access_token) {
      return data.access_token;
    }
  } catch (err) {
    // ignore
  }
  return token;
}

// Live Publish to Facebook Graph API with automatic /me fallback and page token resolution
async function publishToFacebookLive(pageId: string, accessToken: string, videoUrl: string, message: string) {
  try {
    if (!pageId || !accessToken) {
      return { success: false, error: 'Missing Facebook Page ID or Access Token in store configuration' };
    }

    let tokenToUse = accessToken;
    let targetId = pageId;

    const postToFb = async (endpointId: string, tok: string) => {
      if (videoUrl && videoUrl.startsWith('http')) {
        const fbUrl = `https://graph.facebook.com/v20.0/${endpointId}/videos`;
        const res = await fetch(fbUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file_url: videoUrl,
            description: message,
            access_token: tok,
          }),
        });
        return await res.json();
      } else {
        const fbUrl = `https://graph.facebook.com/v20.0/${endpointId}/feed`;
        const res = await fetch(fbUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: message,
            access_token: tok,
          }),
        });
        return await res.json();
      }
    };

    // 1. Try initial post with targetId
    let data = await postToFb(targetId, tokenToUse);
    if (data.id) return { success: true, postId: String(data.post_id || data.id), metaError: null, raw: data };

    // 2. If failed due to "global id" or code 100/200, try posting directly to /me/videos (or /me/feed)
    if (!data.id && (data.error?.message?.includes('global id') || data.error?.code === 100 || data.error?.code === 200 || data.error?.message?.includes('permission'))) {
      console.warn(`[Facebook Live] Post to ${targetId} returned: ${data.error?.message}. Trying /me endpoint fallback...`);
      const meData = await postToFb('me', tokenToUse);
      if (meData.id) return { success: true, postId: String(meData.post_id || meData.id), metaError: null, raw: meData };

      // 3. Try auto-resolving Page Access Token from /me/accounts
      try {
        const accRes = await fetch(`https://graph.facebook.com/v20.0/me/accounts?access_token=${tokenToUse}`);
        const accData = await accRes.json();
        if (accData.data && accData.data.length > 0) {
          const matched = accData.data.find((p: any) => p.id === targetId || p.id === '61595976542545') || accData.data[0];
          if (matched && matched.access_token) {
            tokenToUse = matched.access_token;
            targetId = matched.id;
            console.log(`[Facebook Live] Resolved Page Token for ${matched.name} (${matched.id}). Retrying post...`);
            const retryTarget = await postToFb(targetId, tokenToUse);
            if (retryTarget.id) return { success: true, postId: String(retryTarget.post_id || retryTarget.id), metaError: null, raw: retryTarget };
            const retryMe = await postToFb('me', tokenToUse);
            if (retryMe.id) return { success: true, postId: String(retryMe.post_id || retryMe.id), metaError: null, raw: retryMe };
            data = retryTarget;
          }
        }
      } catch {}

      // 4. Try resolvePageToken
      const resolved = await resolvePageToken(targetId, tokenToUse);
      if (resolved && resolved !== tokenToUse) {
        tokenToUse = resolved;
        const retryResolved = await postToFb(targetId, tokenToUse);
        if (retryResolved.id) return { success: true, postId: String(retryResolved.post_id || retryResolved.id), metaError: null, raw: retryResolved };
        data = retryResolved;
      }
    }

    if (data.id) return { success: true, postId: String(data.post_id || data.id), metaError: null, raw: data };
    const metaError = formatMetaError(data, 'facebook_publish');
    return { success: false, postId: null, error: metaError.message, metaError, raw: data };
  } catch (err: any) {
    const metaError = formatMetaError(err.message, 'facebook_publish_exception');
    return { success: false, postId: null, error: metaError.message, metaError };
  }
}

// Helper: convert relative or local URL to public accessible URL
function toPublicUrl(urlStr?: any): string {
  if (!urlStr) return "";
  const trimmed = String(urlStr).trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  const clean = trimmed.replace(/^\/+/, "");
  return `https://iot-test.metizstoresparc.com/${clean}`;
}

// Helper: ensure 9:16 vertical video exists for Instagram, resolving dedicated 9:16 template video without blur
async function ensureVertical916Video(inputUrl: string): Promise<string> {
  const fallbackUrl = "https://iot-test.metizstoresparc.com/uploads/rendered/cr_789258dae1224162_9x16.mp4";
  if (!inputUrl) return fallbackUrl;
  const trimmed = String(inputUrl).trim();

  const companion916Url = trimmed.includes("_16x9.mp4")
    ? trimmed.replace(/_16x9\.mp4/i, "_9x16.mp4")
    : trimmed.includes("_1x1.mp4")
    ? trimmed.replace(/_1x1\.mp4/i, "_9x16.mp4")
    : trimmed.includes("_4x5.mp4")
    ? trimmed.replace(/_4x5\.mp4/i, "_9x16.mp4")
    : trimmed;

  const public916Url = toPublicUrl(companion916Url);

  // 1. Check if companion 9:16 file already exists locally on disk
  const cleanCandidate = companion916Url.replace(/^https?:\/\/[^\/]+\//i, "").replace(/^\/+/, "");
  const localCandidatePath = join(process.cwd(), cleanCandidate);
  if (existsSync(localCandidatePath)) {
    return public916Url;
  }

  const fileCandidateName = cleanCandidate.split(/[\/\\]/).pop();
  if (fileCandidateName) {
    const renderedCandidatePath = join(process.cwd(), "uploads", "rendered", fileCandidateName);
    if (existsSync(renderedCandidatePath)) {
      return toPublicUrl(`/uploads/rendered/${fileCandidateName}`);
    }
  }

  // 2. Check if a 9:16 MediaItem exists in MongoDB matching this jobId
  try {
    const matchJobId = fileCandidateName?.replace(/_9x16\.mp4$/i, "") || "";
    if (matchJobId) {
      const foundItem: any = await MediaItemModel.findOne({ jobId: matchJobId, ratio: "9:16" }).lean();
      if (foundItem && foundItem.url) {
        return toPublicUrl(foundItem.url);
      }
    }
  } catch {}

  // 3. Fallback: Clean full-frame vertical crop (NO BLUR, NO LETTERBOX)
  try {
    const clean169 = trimmed.replace(/^https?:\/\/[^\/]+\//i, "").replace(/^\/+/, "");
    let local169Path = join(process.cwd(), clean169);

    if (!existsSync(local169Path)) {
      const matchFile = clean169.split("/").pop();
      if (matchFile) {
        const altPath = join(process.cwd(), "uploads", "rendered", matchFile);
        if (existsSync(altPath)) local169Path = altPath;
      }
    }

    if (!existsSync(local169Path) && (trimmed.startsWith("http://") || trimmed.startsWith("https://"))) {
      const resp = await fetch(trimmed);
      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        const tempDir = join(process.cwd(), "uploads", "temp");
        if (!existsSync(tempDir)) await import("fs/promises").then(f => f.mkdir(tempDir, { recursive: true }));
        const dlPath = join(tempDir, `dl_${Date.now()}_16x9.mp4`);
        await import("fs/promises").then(f => f.writeFile(dlPath, Buffer.from(ab)));
        local169Path = dlPath;
      }
    }

    if (existsSync(local169Path)) {
      const renderedDir = join(process.cwd(), "uploads", "rendered");
      if (!existsSync(renderedDir)) await import("fs/promises").then(f => f.mkdir(renderedDir, { recursive: true }));

      const fileName916 = (clean169.split("/").pop() || `auto_${Date.now()}_16x9.mp4`)
        .replace(/_(16x9|1x1|4x5)\.mp4/i, "_9x16.mp4");
      const safeFileName916 = fileName916.endsWith("_9x16.mp4") ? fileName916 : `${fileName916.replace(/\.mp4$/i, "")}_9x16.mp4`;
      const output916LocalPath = join(renderedDir, safeFileName916);

      console.log(`[social_schedule] Converting 16:9 -> 9:16 clean vertical crop for Instagram: ${local169Path} -> ${output916LocalPath}`);
      await runFfmpegCommand([
        "-y",
        "-i", local169Path,
        "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        output916LocalPath
      ]);

      if (existsSync(output916LocalPath)) {
        console.log(`[social_schedule] Successfully generated clean 9:16 video: ${output916LocalPath}`);
        return toPublicUrl(`/uploads/rendered/${safeFileName916}`);
      }
    }
  } catch (convErr) {
    console.warn("[social_schedule] On-the-fly 9:16 conversion failed:", convErr);
  }

  return public916Url;
}

// Live Publish to Instagram Graph API with async container processing
async function publishToInstagramLive(igUserId: string, accessToken: string, videoUrl: string, caption: string) {
  try {
    if (!igUserId || !accessToken) {
      return { success: false, error: 'Missing Instagram Business ID or Access Token in store configuration' };
    }
    if (!videoUrl || !videoUrl.startsWith('http')) {
      return { success: false, error: 'Instagram requires a public video URL' };
    }

    let targetVideoUrl = videoUrl;
    if (!targetVideoUrl || /_(16x9|1x1|4x5)\.mp4/i.test(targetVideoUrl)) {
      targetVideoUrl = await ensureVertical916Video(targetVideoUrl);
    }

    // Step 1: Create media container for Reels
    const containerUrl = `https://graph.facebook.com/v20.0/${igUserId}/media`;
    const containerRes = await fetch(containerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'REELS',
        video_url: targetVideoUrl,
        caption: caption,
        access_token: accessToken,
      }),
    });
    const containerData = await containerRes.json();
    if (!containerData.id) {
      const metaError = formatMetaError(containerData, 'instagram_create_container', containerRes.status);
      return { success: false, postId: null, error: metaError.message, metaError, raw: containerData };
    }

    const creationId = containerData.id;

    // Step 2: Poll container status until FINISHED
    let published = false;
    let publishData: any = null;
    let lastStatus = 'IN_PROGRESS';

    for (let attempt = 0; attempt < 12; attempt++) {
      await new Promise((r) => setTimeout(r, 3000));
      const stRes = await fetch(`https://graph.facebook.com/v20.0/${creationId}?fields=status_code,status&access_token=${accessToken}`);
      const stData = await stRes.json();
      lastStatus = stData.status_code || stData.status || lastStatus;

      if (stData.status_code === 'FINISHED') {
        const publishUrl = `https://graph.facebook.com/v20.0/${igUserId}/media_publish`;
        const pRes = await fetch(publishUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: creationId,
            access_token: accessToken,
          }),
        });
        publishData = await pRes.json();
        if (publishData.id) {
          published = true;
          break;
        }
      } else if (stData.status_code === 'ERROR') {
        const metaError = formatMetaError(stData.status || stData, 'instagram_media_encoding', stRes.status);
        return { success: false, postId: null, error: metaError.message, metaError, raw: stData };
      }
    }

    if (published && publishData?.id) {
      return { success: true, postId: String(publishData.id), metaError: null, raw: publishData };
    } else {
      const metaError = formatMetaError(
        publishData || `Instagram video is still processing (${lastStatus})`,
        'instagram_media_publish'
      );
      return { success: false, postId: null, error: metaError.message, metaError, raw: publishData };
    }
  } catch (err: any) {
    const metaError = formatMetaError(err.message, 'instagram_publish_exception');
    return { success: false, postId: null, error: metaError.message, metaError };
  }
}

/**
 * POST /api/social/schedule
 * Separate API for scheduling posts across Facebook and Instagram
 */
export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json().catch(() => ({}));

    const {
      channels,
      channel,
      startDate,
      scheduledAt: explicitScheduledAt,
      publishMode: explicitPublishMode,
      storeId,
      store_id,
      storeUserId,
      store_user_id,
      userId,
      user_id,
      storeName,
      store_name,
      videoId,
      mediaUrl,
      facebookCaption,
      facebookHashTags,
      instagramCaption,
      instagramHashTags,
      caption,
      message,
      hashtags,
      templateId,
      offerId,
      timezone = 'Asia/Kolkata',
    } = body;

    // Determine target channels
    let targetChannels: string[] = [];
    if (Array.isArray(channels) && channels.length > 0) {
      targetChannels = channels.map((c: string) => String(c).toLowerCase().trim());
    } else if (channel) {
      targetChannels = [String(channel).toLowerCase().trim()];
    } else {
      targetChannels = ['facebook', 'instagram'];
    }

    // Resolve store user - Support storeId, userId, storeUserId, and storeName individually or together
    const idCandidate = storeId || store_id || storeUserId || store_user_id || userId || user_id;
    const nameCandidate = storeName || store_name;

    let storeUserDoc: any = null;

    try {
      // 1. If store user ID provided and is valid ObjectId, search by ID
      if (idCandidate && mongoose.Types.ObjectId.isValid(String(idCandidate).trim())) {
        storeUserDoc = await User.findById(String(idCandidate).trim()).lean();
      }
      // 2. If store name provided (or if ID not found), search by storeName
      if (!storeUserDoc && nameCandidate) {
        const queryStr = String(nameCandidate).trim();
        storeUserDoc = await User.findOne({
          $or: [
            { storeName: new RegExp(`^${queryStr}$`, 'i') },
            { name: new RegExp(`^${queryStr}$`, 'i') },
            { email: new RegExp(`^${queryStr}$`, 'i') }
          ]
        }).lean();
      }
      // 3. If ID candidate was a string like "store4"
      if (!storeUserDoc && idCandidate) {
        const queryStr = String(idCandidate).trim();
        storeUserDoc = await User.findOne({
          $or: [
            { storeName: new RegExp(`^${queryStr}$`, 'i') },
            { name: new RegExp(`^${queryStr}$`, 'i') },
            { email: new RegExp(`^${queryStr}$`, 'i') }
          ]
        }).lean();
      }
      // 4. Fallback: Find store4 or any store with configured social credentials
      if (!storeUserDoc) {
        storeUserDoc = await User.findOne({ storeName: new RegExp('^store4$', 'i') }).lean();
      }
      if (!storeUserDoc) {
        storeUserDoc = await User.findOne({ 'socialCredentials.facebookPageId': { $exists: true, $ne: '' } }).lean();
      }
    } catch (err) {
      console.error('[Store Resolution Error]:', err);
    }

    const validUserObjId = storeUserDoc?._id || (idCandidate && mongoose.Types.ObjectId.isValid(String(idCandidate).trim()) ? new mongoose.Types.ObjectId(String(idCandidate).trim()) : new mongoose.Types.ObjectId('69e9425426e6e857385b4fa6'));
    const storeSocial = storeUserDoc?.socialCredentials || {};
    const fbTargetId = storeSocial.facebookPageId || process.env.FACEBOOK_PAGE_ID || '';
    const fbTargetName = storeSocial.facebookPageName || storeUserDoc?.storeName || (nameCandidate ? String(nameCandidate) : 'Facebook Page');
    const fbAccessToken = storeSocial.facebookPageAccessToken || '';
    const igTargetId = storeSocial.instagramBusinessId || process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || '';
    const igTargetName = storeSocial.instagramUsername || storeUserDoc?.storeName || (nameCandidate ? String(nameCandidate) : 'Instagram Account');

    // Resolve media & video URLs
    let resolvedDefaultVideoUrl = (mediaUrl || '').trim();
    let resolved916VideoUrl = '';
    let resolved169VideoUrl = '';

    if (videoId) {
      const vIdStr = String(videoId).trim();
      let mediaDoc: any = null;
      if (mongoose.Types.ObjectId.isValid(vIdStr)) {
        mediaDoc = await MediaItemModel.findById(vIdStr).lean();
      }
      if (!mediaDoc) {
        mediaDoc = await MediaItemModel.findOne({
          $or: [{ _id: vIdStr }, { jobId: vIdStr }, { url: vIdStr }],
        }).lean();
      }

      if (mediaDoc) {
        resolvedDefaultVideoUrl = mediaDoc.url || resolvedDefaultVideoUrl;
        if (mediaDoc.ratio === '9:16') resolved916VideoUrl = mediaDoc.url;
        if (mediaDoc.ratio === '16:9') resolved169VideoUrl = mediaDoc.url;

        if (mediaDoc.jobId) {
          const siblingMedia = await MediaItemModel.find({ jobId: mediaDoc.jobId }).lean();
          siblingMedia.forEach((m: any) => {
            if (m.ratio === '9:16' && !resolved916VideoUrl) resolved916VideoUrl = m.url;
            if (m.ratio === '16:9' && !resolved169VideoUrl) resolved169VideoUrl = m.url;
          });
        }
      }
    }

    if (!resolved169VideoUrl) resolved169VideoUrl = resolvedDefaultVideoUrl;
    if (!resolved916VideoUrl || /_(16x9|1x1|4x5)\.mp4/i.test(resolved916VideoUrl)) {
      resolved916VideoUrl = await ensureVertical916Video(resolved169VideoUrl || resolvedDefaultVideoUrl);
    }

    resolved169VideoUrl = toPublicUrl(resolved169VideoUrl);
    resolved916VideoUrl = toPublicUrl(resolved916VideoUrl);

    // Check if resolved916VideoUrl exists locally on disk; if not, ensure clean vertical 9:16 video
    const clean916Path = resolved916VideoUrl.replace(/^https?:\/\/[^\/]+\//i, "").replace(/^\/+/, "");
    const localCandidate916 = join(process.cwd(), clean916Path);
    const fileName916 = clean916Path.split(/[\/\\]/).pop();
    const altCandidate916 = fileName916 ? join(process.cwd(), "uploads", "rendered", fileName916) : "";

    if (!existsSync(localCandidate916) && (!altCandidate916 || !existsSync(altCandidate916))) {
      console.warn(`[social_schedule] 9:16 companion file not found on disk, resolving: ${resolved916VideoUrl}`);
      resolved916VideoUrl = await ensureVertical916Video(resolved169VideoUrl);
      resolved916VideoUrl = toPublicUrl(resolved916VideoUrl);
    }

    // Calculate timing
    const timing =
      explicitPublishMode === 'now'
        ? {
            scheduledAt: new Date(),
            publishMode: 'now' as const,
            status: 'published' as const,
            isInstant: true,
            reason: 'Explicitly requested publish now',
          }
        : calculateScheduleTiming(startDate, explicitScheduledAt);

    // Ensure a unique Offer ID exists on our side and link/create Offer doc
    let resolvedOfferId = offerId ? String(offerId).trim() : '';
    let linkedOfferDoc: any = null;
    if (resolvedOfferId) {
      const offerQuery = mongoose.Types.ObjectId.isValid(resolvedOfferId)
        ? { $or: [{ _id: resolvedOfferId }, { offerId: resolvedOfferId }] }
        : { offerId: resolvedOfferId };
      linkedOfferDoc = await Offer.findOne(offerQuery).lean().catch(() => null);
      if (linkedOfferDoc?.offerId) resolvedOfferId = linkedOfferDoc.offerId;
    } else {
      resolvedOfferId = await generateUniqueOfferId();
    }

    if (!linkedOfferDoc) {
      try {
        const offerStart = startDate ? new Date(startDate) : new Date();
        const offerEnd = body.endDate ? new Date(body.endDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        linkedOfferDoc = await Offer.create({
          storeUserId: validUserObjId,
          offerId: resolvedOfferId,
          offerName: String(body.offerName || caption || message || `Offer ${resolvedOfferId}`).trim().slice(0, 120),
          offerDescription: String(body.offerDescription || caption || message || 'Promotional Offer').trim(),
          tagline: body.tagline ? String(body.tagline).trim() : undefined,
          startDate: isNaN(offerStart.getTime()) ? new Date() : offerStart,
          endDate: isNaN(offerEnd.getTime()) ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) : offerEnd,
          isActive: true,
        });
      } catch (offerErr) {
        console.warn('[POST /api/social/schedule] Offer auto-create warning:', offerErr);
      }
    }

    const createdPosts: any[] = [];

    // Schedule / Publish for Facebook
    if (targetChannels.includes('facebook')) {
      const fbMessage = formatSocialMessage(
        facebookCaption || caption || message || 'Special In-Store Promotional Offer!',
        facebookHashTags || hashtags
      );

      let fbLiveResult: any = null;
      if (timing.isInstant) {
        fbLiveResult = await publishToFacebookLive(fbTargetId, fbAccessToken, resolved169VideoUrl, fbMessage);
      }

      const fbMetaPostId = fbLiveResult?.success && fbLiveResult?.postId ? String(fbLiveResult.postId) : null;
      const fbStatus = timing.isInstant ? (fbMetaPostId ? 'published' : 'failed') : timing.status;
      const fbPublishedAt = timing.isInstant && fbMetaPostId ? new Date() : null;

      const fbPost = await SocialPost.create({
        storeUserId: validUserObjId,
        channel: 'facebook',
        message: fbMessage,
        mediaType: resolved169VideoUrl ? 'video' : 'none',
        mediaUrl: resolved169VideoUrl,
        templateId: templateId ? String(templateId) : '',
        offerId: resolvedOfferId,
        offerRef: linkedOfferDoc?._id || null,
        publishMode: timing.publishMode,
        scheduledAt: timing.scheduledAt,
        timezone,
        status: fbStatus,
        publishedAt: fbPublishedAt,
        externalPostId: fbMetaPostId,
        metaPostId: fbMetaPostId,
        metaError: fbLiveResult?.metaError || null,
        errorMessage: fbLiveResult?.error || null,
        targetAccountId: fbTargetId,
        targetAccountName: fbTargetName,
      });

      await syncOfferMetaPost({
        offerId: resolvedOfferId,
        offerRef: linkedOfferDoc?._id,
        channel: 'facebook',
        metaPostId: fbMetaPostId,
        socialPostId: fbPost._id,
        status: fbStatus,
        publishedAt: fbPublishedAt,
        errorMessage: fbLiveResult?.error || null,
      });

      createdPosts.push({
        channel: 'facebook',
        postId: String(fbPost._id),
        offerId: resolvedOfferId,
        status: fbPost.status,
        publishMode: fbPost.publishMode,
        scheduledAt: fbPost.scheduledAt,
        mediaUrl: fbPost.mediaUrl,
        message: fbPost.message,
        metaPostId: fbMetaPostId,
        externalPostId: fbMetaPostId,
        metaError: fbLiveResult?.metaError || fbLiveResult?.error || undefined,
      });
    }

    // Schedule / Publish for Instagram
    if (targetChannels.includes('instagram')) {
      const igMessage = formatSocialMessage(
        instagramCaption || caption || message || 'Exclusive Mega Offer! Grab yours before time runs out! 🔥',
        instagramHashTags || hashtags
      );

      let igLiveResult: any = null;
      if (timing.isInstant) {
        igLiveResult = await publishToInstagramLive(igTargetId, fbAccessToken, resolved916VideoUrl, igMessage);
      }

      const igMetaPostId = igLiveResult?.success && igLiveResult?.postId ? String(igLiveResult.postId) : null;
      const igStatus = timing.isInstant ? (igMetaPostId ? 'published' : 'failed') : timing.status;
      const igPublishedAt = timing.isInstant && igMetaPostId ? new Date() : null;

      const igPost = await SocialPost.create({
        storeUserId: validUserObjId,
        channel: 'instagram',
        message: igMessage,
        mediaType: resolved916VideoUrl ? 'video' : 'none',
        mediaUrl: resolved916VideoUrl,
        templateId: templateId ? String(templateId) : '',
        offerId: resolvedOfferId,
        offerRef: linkedOfferDoc?._id || null,
        publishMode: timing.publishMode,
        scheduledAt: timing.scheduledAt,
        timezone,
        status: igStatus,
        publishedAt: igPublishedAt,
        externalPostId: igMetaPostId,
        metaPostId: igMetaPostId,
        metaError: igLiveResult?.metaError || null,
        errorMessage: igLiveResult?.error || null,
        targetAccountId: igTargetId,
        targetAccountName: igTargetName,
      });

      await syncOfferMetaPost({
        offerId: resolvedOfferId,
        offerRef: linkedOfferDoc?._id,
        channel: 'instagram',
        metaPostId: igMetaPostId,
        socialPostId: igPost._id,
        status: igStatus,
        publishedAt: igPublishedAt,
        errorMessage: igLiveResult?.error || null,
      });

      createdPosts.push({
        channel: 'instagram',
        postId: String(igPost._id),
        offerId: resolvedOfferId,
        status: igPost.status,
        publishMode: igPost.publishMode,
        scheduledAt: igPost.scheduledAt,
        mediaUrl: igPost.mediaUrl,
        message: igPost.message,
        metaPostId: igMetaPostId,
        externalPostId: igMetaPostId,
        metaError: igLiveResult?.metaError || igLiveResult?.error || undefined,
      });
    }

    const fbPostOut = createdPosts.find((p) => p.channel === 'facebook');
    const igPostOut = createdPosts.find((p) => p.channel === 'instagram');

    return NextResponse.json({
      success: true,
      offerId: resolvedOfferId,
      facebookPostId: fbPostOut?.metaPostId || null,
      instagramPostId: igPostOut?.metaPostId || null,
      store: {
        storeId: String(validUserObjId),
        storeName: storeUserDoc?.storeName || 'store4',
        facebookPageId: fbTargetId,
        instagramBusinessId: igTargetId,
      },
      message: timing.isInstant
        ? 'Social media posts processed for immediate publishing!'
        : 'Social media posts scheduled successfully!',
      timing: {
        mode: timing.publishMode,
        scheduledAt: timing.scheduledAt,
        reason: timing.reason,
      },
      channels: targetChannels,
      posts: createdPosts,
    });
  } catch (error: any) {
    console.error('[POST /api/social/schedule] Error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to schedule social media posts' },
      { status: 500 }
    );
  }
}
