import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db';
import Offer from '@/models/Offer';
import SocialPost from '@/models/SocialPost';
import PostBoost from '@/models/PostBoost';
import User from '@/models/User';
import { isFakePlaceholderPostId } from '@/lib/meta/metaGraph';
import {
  authenticateBoostRequest,
  corsJson,
  handleCorsOptions,
} from '@/lib/meta/apiAccess';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return handleCorsOptions();
}

function sanitizeStore(u: any) {
  const sc = u?.socialCredentials || {};
  return {
    _id: String(u._id),
    storeName: u.storeName || u.username || 'Store',
    username: u.username || '',
    email: u.email || '',
    storeLocation: u.storeLocation || u.location || '',
    role: u.role,
    hasFacebook: Boolean(sc.facebookPageId && sc.facebookPageAccessToken),
    hasFacebookPageId: Boolean(sc.facebookPageId),
    facebookPageName: sc.facebookPageName || '',
    facebookPageId: sc.facebookPageId || '',
    hasInstagram: Boolean(sc.instagramBusinessId && sc.facebookPageAccessToken),
    instagramUsername: sc.instagramUsername || '',
    instagramBusinessId: sc.instagramBusinessId || '',
    hasAdAccount: Boolean(sc.adAccountId),
    adAccountId: sc.adAccountId || '',
    hasAdsToken: Boolean(sc.metaAdsAccessToken || sc.facebookPageAccessToken),
    metaCurrency: sc.metaCurrency || 'USD',
  };
}

/**
 * GET /api/social/offers-ads
 * Unified endpoint for both Central Admin / Account Admin (all managed stores)
 * and Store Users (their own store) to view Offers, Meta Post IDs (FB/IG),
 * publish errors, and Boosted Ads history.
 */
export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);

    const requesterId = searchParams.get('userId') || searchParams.get('storeUserId') || auth.userId || '';
    const requestedRole = (searchParams.get('role') || auth.role || '').toLowerCase();
    const filterStoreId = searchParams.get('filterStoreId') || searchParams.get('storeId') || '';
    const search = (searchParams.get('search') || '').trim();
    const hasMetaPost = searchParams.get('hasMetaPost') || 'all';
    const limit = Math.max(1, Math.min(300, parseInt(searchParams.get('limit') || '150', 10)));

    let requesterDoc: any = null;
    if (requesterId && mongoose.Types.ObjectId.isValid(requesterId)) {
      requesterDoc = await User.findById(requesterId).lean();
    }

    const effectiveRole = (requesterDoc?.role || requestedRole || 'store').toLowerCase();
    const isGlobalAdmin = ['admin', 'superuser', 'developer', 'external_api'].includes(effectiveRole);
    const isAccountAdmin = effectiveRole === 'account_admin';

    // Determine accessible stores
    let storeDocs: any[] = [];
    if (isGlobalAdmin) {
      storeDocs = await User.find({
        role: { $in: ['store', 'demo_store', 'user', 'account_admin'] },
      })
        .select('storeName username email storeLocation location role socialCredentials controllerId createdBy')
        .sort({ storeName: 1, username: 1 })
        .lean();
    } else if (isAccountAdmin && requesterDoc) {
      storeDocs = await User.find({
        $or: [
          { _id: requesterDoc._id },
          { controllerId: requesterDoc._id },
          { createdBy: requesterDoc._id },
          ...(requesterDoc.customerId ? [{ customerId: requesterDoc.customerId }] : []),
        ],
      })
        .select('storeName username email storeLocation location role socialCredentials controllerId createdBy')
        .sort({ storeName: 1, username: 1 })
        .lean();
    } else if (requesterDoc) {
      storeDocs = [requesterDoc];
    }

    const storeMap = new Map<string, any>();
    for (const s of storeDocs) {
      storeMap.set(String(s._id), sanitizeStore(s));
    }

    let queryStoreIds: mongoose.Types.ObjectId[] | null = null;
    if (filterStoreId && mongoose.Types.ObjectId.isValid(filterStoreId)) {
      if (isGlobalAdmin || storeMap.has(filterStoreId)) {
        queryStoreIds = [new mongoose.Types.ObjectId(filterStoreId)];
      } else {
        queryStoreIds = [];
      }
    } else if (!isGlobalAdmin) {
      queryStoreIds = storeDocs.map((s: any) => s._id);
    }

    const storeFilter: any = queryStoreIds !== null ? { storeUserId: { $in: queryStoreIds } } : {};

    // Fetch offers, social posts, and boosts in parallel
    const offerFilter: any = { ...storeFilter };
    if (search) {
      const rx = { $regex: search, $options: 'i' };
      offerFilter.$or = [
        { offerId: rx },
        { offerName: rx },
        { offerDescription: rx },
        { facebookPostId: rx },
        { instagramPostId: rx },
      ];
    }

    const [offers, socialPosts, boosts] = await Promise.all([
      Offer.find(offerFilter).sort({ createdAt: -1 }).limit(limit).lean(),
      SocialPost.find(storeFilter).sort({ createdAt: -1 }).limit(600).lean(),
      PostBoost.find(storeFilter).sort({ createdAt: -1 }).limit(400).lean(),
    ]);

    // If global admin saw store IDs inside offers/posts not in storeDocs, look them up gracefully
    const missingIds = new Set<string>();
    for (const o of offers) {
      if (o.storeUserId && !storeMap.has(String(o.storeUserId))) missingIds.add(String(o.storeUserId));
    }
    for (const p of socialPosts) {
      if (p.storeUserId && !storeMap.has(String(p.storeUserId))) missingIds.add(String(p.storeUserId));
    }
    if (missingIds.size > 0) {
      const extras = await User.find({
        _id: { $in: Array.from(missingIds).filter((id) => mongoose.Types.ObjectId.isValid(id)) },
      })
        .select('storeName username email storeLocation location role socialCredentials')
        .lean();
      for (const e of extras) {
        storeMap.set(String(e._id), sanitizeStore(e));
      }
    }

    // Index social posts & boosts by offerId and offer _id
    const postsByOffer = new Map<string, any[]>();
    const pushToMap = (map: Map<string, any[]>, key: string, val: any) => {
      if (!key) return;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(val);
    };

    for (const p of socialPosts) {
      const realPostId =
        p.metaPostId && !isFakePlaceholderPostId(p.metaPostId)
          ? p.metaPostId
          : p.externalPostId && !isFakePlaceholderPostId(p.externalPostId)
          ? p.externalPostId
          : null;

      const enrichedPost = {
        ...p,
        _id: String(p._id),
        storeUserId: String(p.storeUserId),
        store: storeMap.get(String(p.storeUserId)) || null,
        realMetaPostId: realPostId,
        isPlaceholderId: Boolean(!realPostId && p.externalPostId && isFakePlaceholderPostId(p.externalPostId)),
      };

      if (p.offerId) pushToMap(postsByOffer, String(p.offerId), enrichedPost);
      if (p.offerRef) pushToMap(postsByOffer, String(p.offerRef), enrichedPost);
    }

    const boostsByOffer = new Map<string, any[]>();
    for (const b of boosts) {
      const enrichedBoost = {
        ...b,
        _id: String(b._id),
        storeUserId: String(b.storeUserId),
        store: storeMap.get(String(b.storeUserId)) || null,
      };
      if (b.offerId) pushToMap(boostsByOffer, String(b.offerId), enrichedBoost);
      if (b.offerRef) pushToMap(boostsByOffer, String(b.offerRef), enrichedBoost);
    }

    const pickChannelPost = (list: any[], ch: 'facebook' | 'instagram', offerDoc: any) => {
      const channelPosts = list.filter((p) => p.channel === ch);
      const withRealId = channelPosts.find((p) => Boolean(p.realMetaPostId));
      const latest = withRealId || channelPosts[0] || null;
      const directId =
        ch === 'facebook'
          ? offerDoc.facebookPostId || offerDoc.metaPosts?.facebook?.postId
          : offerDoc.instagramPostId || offerDoc.metaPosts?.instagram?.postId;
      const validDirectId = directId && !isFakePlaceholderPostId(directId) ? String(directId) : null;

      if (!latest && !validDirectId) return null;

      return {
        socialPostId: latest?._id || null,
        metaPostId: latest?.realMetaPostId || validDirectId || null,
        externalPostId: latest?.externalPostId || validDirectId || null,
        isPlaceholderId: Boolean(latest?.isPlaceholderId && !validDirectId),
        status: latest?.status || offerDoc.metaPosts?.[ch]?.status || (validDirectId ? 'published' : 'unknown'),
        mediaUrl: latest?.mediaUrl || '',
        mediaType: latest?.mediaType || 'none',
        message: latest?.message || '',
        scheduledAt: latest?.scheduledAt || null,
        publishedAt: latest?.publishedAt || offerDoc.metaPosts?.[ch]?.publishedAt || null,
        errorMessage: latest?.errorMessage || offerDoc.metaPosts?.[ch]?.errorMessage || null,
        metaError: latest?.metaError || null,
      };
    };

    let items = offers.map((o: any) => {
      const key1 = o.offerId ? String(o.offerId) : '';
      const key2 = String(o._id);
      const seenPostIds = new Set<string>();
      const linkedPosts: any[] = [];
      for (const p of [...(postsByOffer.get(key1) || []), ...(postsByOffer.get(key2) || [])]) {
        if (!seenPostIds.has(p._id)) {
          seenPostIds.add(p._id);
          linkedPosts.push(p);
        }
      }
      const seenBoostIds = new Set<string>();
      const linkedBoosts: any[] = [];
      for (const b of [...(boostsByOffer.get(key1) || []), ...(boostsByOffer.get(key2) || [])]) {
        if (!seenBoostIds.has(b._id)) {
          seenBoostIds.add(b._id);
          linkedBoosts.push(b);
        }
      }

      const facebookPost = pickChannelPost(linkedPosts, 'facebook', o);
      const instagramPost = pickChannelPost(linkedPosts, 'instagram', o);

      return {
        _id: String(o._id),
        offerId: o.offerId || String(o._id),
        offerName: o.offerName,
        offerDescription: o.offerDescription,
        tagline: o.tagline || '',
        startDate: o.startDate,
        endDate: o.endDate,
        isActive: o.isActive,
        createdAt: o.createdAt,
        storeUserId: String(o.storeUserId),
        store: storeMap.get(String(o.storeUserId)) || null,
        facebookPost,
        instagramPost,
        hasMetaPostId: Boolean(facebookPost?.metaPostId || instagramPost?.metaPostId),
        hasFailedPost: Boolean(facebookPost?.status === 'failed' || instagramPost?.status === 'failed'),
        postsCount: linkedPosts.length,
        boosts: linkedBoosts,
        boostsCount: linkedBoosts.length,
        activeBoostsCount: linkedBoosts.filter((b) => b.status === 'active').length,
        failedBoostsCount: linkedBoosts.filter((b) => b.status === 'failed').length,
      };
    });

    if (hasMetaPost === 'yes') {
      items = items.filter((i) => i.hasMetaPostId);
    } else if (hasMetaPost === 'no') {
      items = items.filter((i) => !i.hasMetaPostId);
    } else if (hasMetaPost === 'failed') {
      items = items.filter((i) => i.hasFailedPost);
    }

    // Collect orphan social posts (not linked to any Offer returned)
    const offerKeysReturned = new Set<string>();
    for (const o of offers) {
      if (o.offerId) offerKeysReturned.add(String(o.offerId));
      offerKeysReturned.add(String(o._id));
    }

    const orphanPosts = socialPosts
      .filter((p: any) => {
        if (p.offerId && offerKeysReturned.has(String(p.offerId))) return false;
        if (p.offerRef && offerKeysReturned.has(String(p.offerRef))) return false;
        if (search) {
          const s = search.toLowerCase();
          return (
            String(p.message || '').toLowerCase().includes(s) ||
            String(p.offerId || '').toLowerCase().includes(s) ||
            String(p.metaPostId || p.externalPostId || '').toLowerCase().includes(s)
          );
        }
        return true;
      })
      .slice(0, 60)
      .map((p: any) => ({
        ...p,
        _id: String(p._id),
        storeUserId: String(p.storeUserId),
        store: storeMap.get(String(p.storeUserId)) || null,
        realMetaPostId:
          p.metaPostId && !isFakePlaceholderPostId(p.metaPostId)
            ? p.metaPostId
            : p.externalPostId && !isFakePlaceholderPostId(p.externalPostId)
            ? p.externalPostId
            : null,
      }));

    const allBoostsFormatted = boosts.map((b: any) => ({
      ...b,
      _id: String(b._id),
      storeUserId: String(b.storeUserId),
      store: storeMap.get(String(b.storeUserId)) || null,
    }));

    const summary = {
      totalStores: storeDocs.length,
      totalOffers: items.length,
      withMetaPostIdCount: items.filter((i) => i.hasMetaPostId).length,
      failedPostsCount: items.filter((i) => i.hasFailedPost).length,
      totalBoosts: allBoostsFormatted.length,
      activeBoosts: allBoostsFormatted.filter((b) => b.status === 'active').length,
      pausedBoosts: allBoostsFormatted.filter((b) => b.status === 'paused').length,
      failedBoosts: allBoostsFormatted.filter((b) => b.status === 'failed').length,
    };

    return corsJson({
      success: true,
      role: effectiveRole,
      isAdminView: isGlobalAdmin || isAccountAdmin,
      stores: Array.from(storeMap.values()),
      items,
      orphanPosts,
      boosts: allBoostsFormatted,
      summary,
    });
  } catch (error: any) {
    console.error('[GET /api/social/offers-ads] Error:', error);
    return corsJson(
      { success: false, message: 'Failed to fetch offers and ads', error: error?.message },
      { status: 500 }
    );
  }
}
