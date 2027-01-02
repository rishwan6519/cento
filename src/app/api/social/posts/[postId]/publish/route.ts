import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db';
import SocialPost from '@/models/SocialPost';
import { generateUniqueOfferId } from '@/lib/generateOfferId';
import {
  publishToFacebookLive,
  publishToInstagramLive,
  resolveStoreMetaCredentials,
  syncOfferMetaPost,
} from '@/lib/meta/metaGraph';

export const dynamic = 'force-dynamic';

/**
 * POST /api/social/posts/[postId]/publish
 * Publishes or retries a scheduled/failed SocialPost live to Meta (Facebook/Instagram),
 * captures the real Meta post ID, syncs it to the linked Offer, and returns full Meta errors if any.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    await connectToDatabase();
    const { postId } = await params;

    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      return NextResponse.json({ success: false, message: 'Invalid post ID' }, { status: 400 });
    }

    const post = await SocialPost.findById(postId);
    if (!post) {
      return NextResponse.json({ success: false, message: 'Social post not found' }, { status: 404 });
    }

    if (post.channel !== 'facebook' && post.channel !== 'instagram') {
      return NextResponse.json(
        { success: false, message: `Live Meta publishing is only supported for facebook and instagram (got '${post.channel}').` },
        { status: 400 }
      );
    }

    const creds = await resolveStoreMetaCredentials(post.storeUserId);
    let offerId = post.offerId?.trim() || '';
    if (!offerId) {
      offerId = await generateUniqueOfferId();
      post.offerId = offerId;
    }

    let result;
    if (post.channel === 'facebook') {
      result = await publishToFacebookLive(
        creds.facebookPageId,
        creds.facebookPageAccessToken,
        post.mediaUrl || '',
        post.message,
        post.mediaType
      );
    } else {
      result = await publishToInstagramLive(
        creds.instagramBusinessId,
        creds.facebookPageAccessToken,
        post.mediaUrl || '',
        post.message,
        post.mediaType,
        creds.facebookPageId
      );
    }

    const metaPostId = result.success && result.postId ? String(result.postId) : null;
    post.status = metaPostId ? 'published' : 'failed';
    post.publishedAt = metaPostId ? new Date() : null;
    post.metaPostId = metaPostId;
    post.externalPostId = metaPostId;
    post.metaError = result.metaError || null;
    post.errorMessage = result.error || null;
    post.publishMode = 'now';
    await post.save();

    await syncOfferMetaPost({
      offerId,
      offerRef: post.offerRef,
      channel: post.channel,
      metaPostId,
      socialPostId: post._id,
      status: post.status,
      publishedAt: post.publishedAt,
      errorMessage: result.error || null,
    });

    if (!metaPostId) {
      return NextResponse.json(
        {
          success: false,
          message: `Failed to publish to ${post.channel}: ${result.error || 'Meta API error'}`,
          offerId,
          metaPostId: null,
          error: result.error,
          metaError: result.metaError,
          data: post,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Published live to ${post.channel} successfully!`,
      offerId,
      metaPostId,
      data: post,
    });
  } catch (error: any) {
    console.error('[POST /api/social/posts/[postId]/publish] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to publish post', error: error?.message },
      { status: 500 }
    );
  }
}
