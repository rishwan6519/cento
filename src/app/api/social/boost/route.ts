import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db';
import Offer from '@/models/Offer';
import SocialPost from '@/models/SocialPost';
import PostBoost from '@/models/PostBoost';
import User from '@/models/User';
import {
  buildMetaTargeting,
  formatMetaError,
  isFakePlaceholderPostId,
  normalizeAdAccountId,
  pushMetaPostBoost,
  resolveStoreMetaCredentials,
} from '@/lib/meta/metaGraph';
import {
  authenticateBoostRequest,
  corsJson,
  handleCorsOptions,
} from '@/lib/meta/apiAccess';

export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return handleCorsOptions();
}

function generateBoostId(): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `BOOST-${rand}`;
}

async function resolveAccessibleStoreIds(
  requesterId?: string | null,
  requesterRole?: string | null,
  filterStoreId?: string | null
): Promise<{ isGlobalAdmin: boolean; storeIds: mongoose.Types.ObjectId[] | null; requesterDoc: any }> {
  let requesterDoc: any = null;
  if (requesterId && mongoose.Types.ObjectId.isValid(requesterId)) {
    requesterDoc = await User.findById(requesterId).select('_id role controllerId createdBy customerId storeName').lean();
  }

  const effectiveRole = (requesterDoc?.role || requesterRole || '').toLowerCase();
  const isGlobalAdmin = ['admin', 'superuser', 'developer', 'external_api'].includes(effectiveRole);
  const isAccountAdmin = effectiveRole === 'account_admin';

  if (filterStoreId && mongoose.Types.ObjectId.isValid(filterStoreId)) {
    const targetObjId = new mongoose.Types.ObjectId(filterStoreId);
    if (isGlobalAdmin) {
      return { isGlobalAdmin: true, storeIds: [targetObjId], requesterDoc };
    }
    if (isAccountAdmin && requesterDoc) {
      const managed = await User.find({
        $or: [
          { _id: requesterDoc._id },
          { controllerId: requesterDoc._id },
          { createdBy: requesterDoc._id },
          ...(requesterDoc.customerId ? [{ customerId: requesterDoc.customerId }] : []),
        ],
      })
        .select('_id')
        .lean();
      const allowedSet = new Set(managed.map((u: any) => String(u._id)));
      if (allowedSet.has(String(targetObjId))) {
        return { isGlobalAdmin: false, storeIds: [targetObjId], requesterDoc };
      }
      return { isGlobalAdmin: false, storeIds: [], requesterDoc };
    }
    return { isGlobalAdmin: false, storeIds: [targetObjId], requesterDoc };
  }

  if (isGlobalAdmin) {
    return { isGlobalAdmin: true, storeIds: null, requesterDoc };
  }

  if (isAccountAdmin && requesterDoc) {
    const managed = await User.find({
      $or: [
        { _id: requesterDoc._id },
        { controllerId: requesterDoc._id },
        { createdBy: requesterDoc._id },
        ...(requesterDoc.customerId ? [{ customerId: requesterDoc.customerId }] : []),
      ],
    })
      .select('_id')
      .lean();
    return { isGlobalAdmin: false, storeIds: managed.map((u: any) => u._id), requesterDoc };
  }

  if (requesterDoc?._id) {
    return { isGlobalAdmin: false, storeIds: [requesterDoc._id], requesterDoc };
  }

  return { isGlobalAdmin: false, storeIds: null, requesterDoc: null };
}

/**
 * Finds the real Meta post ID for a given offerId + channel.
 * Checks SocialPost documents first (most recent published with real Meta ID),
 * then falls back to Offer.facebookPostId / Offer.instagramPostId / Offer.metaPosts.
 */
async function findMetaPostForOffer(
  offerDoc: any | null,
  offerIdStr: string,
  channel: 'facebook' | 'instagram',
  socialPostIdOverride?: string
): Promise<{
  metaPostId: string | null;
  socialPost: any | null;
  reason?: string;
  originalMetaError?: any;
}> {
  if (socialPostIdOverride && mongoose.Types.ObjectId.isValid(socialPostIdOverride)) {
    const sp: any = await SocialPost.findById(socialPostIdOverride).lean();
    if (sp) {
      const candidate = sp.metaPostId || sp.externalPostId;
      if (candidate && !isFakePlaceholderPostId(candidate)) {
        return { metaPostId: String(candidate).trim(), socialPost: sp };
      }
      return {
        metaPostId: null,
        socialPost: sp,
        reason:
          sp.status === 'failed'
            ? `Social post failed during publishing: ${sp.errorMessage || 'Unknown Meta error'}`
            : sp.status === 'scheduled'
            ? `Social post is still scheduled for ${sp.scheduledAt ? new Date(sp.scheduledAt).toISOString() : 'later'} and has not been published to ${channel} yet.`
            : `Social post does not have a valid Meta ${channel} post ID.`,
        originalMetaError: sp.metaError || null,
      };
    }
  }

  // Search SocialPost records linked to this offer
  const offerKeys = new Set<string>();
  if (offerIdStr) offerKeys.add(offerIdStr);
  if (offerDoc?.offerId) offerKeys.add(String(offerDoc.offerId));
  if (offerDoc?._id) offerKeys.add(String(offerDoc._id));

  const orConds: any[] = [];
  for (const key of offerKeys) {
    orConds.push({ offerId: key });
    if (mongoose.Types.ObjectId.isValid(key)) {
      orConds.push({ offerRef: new mongoose.Types.ObjectId(key) });
    }
  }

  if (orConds.length > 0) {
    const posts: any[] = await SocialPost.find({
      channel,
      $or: orConds,
    })
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean();

    for (const p of posts) {
      const candidate = p.metaPostId || p.externalPostId;
      if (candidate && !isFakePlaceholderPostId(candidate)) {
        return { metaPostId: String(candidate).trim(), socialPost: p };
      }
    }

    if (posts.length > 0) {
      const latest = posts[0];
      const latestCandidate = latest.metaPostId || latest.externalPostId;
      if (latest.status === 'failed') {
        return {
          metaPostId: null,
          socialPost: latest,
          reason: `The latest ${channel} post for offerId '${offerIdStr}' failed to publish on Meta: ${latest.errorMessage || 'Unknown error'}`,
          originalMetaError: latest.metaError || null,
        };
      }
      if (latest.status === 'scheduled') {
        return {
          metaPostId: null,
          socialPost: latest,
          reason: `The ${channel} post for offerId '${offerIdStr}' is scheduled for ${latest.scheduledAt ? new Date(latest.scheduledAt).toISOString() : 'future'} and has not returned a Meta post ID yet.`,
        };
      }
      if (latestCandidate && isFakePlaceholderPostId(latestCandidate)) {
        return {
          metaPostId: null,
          socialPost: latest,
          reason: `Only a placeholder post ID (${latestCandidate}) was found for offerId '${offerIdStr}' on ${channel}. Re-publish the post live to Meta to get a real Meta post ID.`,
        };
      }
    }
  }

  // Fallback to Offer document fields
  if (offerDoc) {
    const directId =
      channel === 'facebook'
        ? offerDoc.facebookPostId || offerDoc.metaPosts?.facebook?.postId
        : offerDoc.instagramPostId || offerDoc.metaPosts?.instagram?.postId;
    if (directId && !isFakePlaceholderPostId(directId)) {
      return { metaPostId: String(directId).trim(), socialPost: null };
    }
    const chInfo = offerDoc.metaPosts?.[channel];
    if (chInfo?.errorMessage) {
      return {
        metaPostId: null,
        socialPost: null,
        reason: `No valid Meta ${channel} post ID found for offerId '${offerIdStr}'. Last error: ${chInfo.errorMessage}`,
      };
    }
  }

  return {
    metaPostId: null,
    socialPost: null,
    reason: `No published ${channel} Meta post ID found for offerId '${offerIdStr}'. Please publish the offer to ${channel} first.`,
  };
}

// ─── GET /api/social/boost ───────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);

    const requesterId = searchParams.get('userId') || searchParams.get('storeUserId') || auth.userId;
    const filterStoreId = searchParams.get('filterStoreId') || searchParams.get('storeId');
    const offerId = searchParams.get('offerId');
    const channel = searchParams.get('channel');
    const status = searchParams.get('status');
    const search = searchParams.get('search');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(200, parseInt(searchParams.get('limit') || '50', 10)));

    const scope = await resolveAccessibleStoreIds(requesterId, auth.role, filterStoreId);
    const filter: Record<string, any> = {};

    if (scope.storeIds !== null) {
      filter.storeUserId = { $in: scope.storeIds };
    }
    if (offerId && offerId.trim()) {
      filter.offerId = offerId.trim();
    }
    if (channel && channel !== 'all') {
      filter.channel = channel.toLowerCase();
    }
    if (status && status !== 'all') {
      filter.status = status.toLowerCase();
    }
    if (search && search.trim()) {
      const rx = { $regex: search.trim(), $options: 'i' };
      filter.$or = [
        { boostId: rx },
        { offerId: rx },
        { offerName: rx },
        { campaignName: rx },
        { metaPostId: rx },
        { metaCampaignId: rx },
        { metaAdId: rx },
      ];
    }

    const [total, boosts] = await Promise.all([
      PostBoost.countDocuments(filter),
      PostBoost.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('storeUserId', 'storeName username email storeLocation')
        .lean(),
    ]);

    return corsJson({
      success: true,
      data: boosts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error('[GET /api/social/boost] Error:', error);
    return corsJson(
      { success: false, message: 'Failed to fetch post boosts', error: error?.message },
      { status: 500 }
    );
  }
}

// ─── POST /api/social/boost ──────────────────────────────────────────────────
/**
 * Post Boosting API:
 * - Accepts offerId (looks up corresponding Meta post ID automatically)
 * - Accepts all Meta Marketing API boost fields (campaign, budget, schedule,
 *   optimization, billing, bid, targeting/audience, placements, CTA, overrides)
 * - Pushes boost to Meta Ads Manager (Campaign -> AdSet -> Creative -> Ad)
 * - Returns full structured Meta response & any Meta error in the response
 */
export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));

    const {
      offerId: rawOfferId,
      offer_id,
      socialPostId,
      social_post_id,
      channel: rawChannel,
      channels: rawChannels,
      metaPostId: explicitMetaPostId,
      meta_post_id,
      storeUserId: bodyStoreUserId,
      storeId: bodyStoreId,
      storeName: bodyStoreName,
      store_name: bodyStoreNameSnake,
      userId: bodyUserId,
      externalSource,
      external_source,
      externalReferenceId,
      external_reference_id,
      budget: genericBudget,
      // Meta credential overrides
      adAccountId: overrideAdAccountId,
      ad_account_id,
      accessToken: overrideAccessToken,
      access_token,
      facebookPageId: overrideFbPageId,
      instagramBusinessId: overrideIgBizId,
      // Campaign fields
      campaignName,
      campaign_name,
      objective = 'OUTCOME_ENGAGEMENT',
      buyingType,
      buying_type,
      specialAdCategories,
      special_ad_categories,
      useCampaignBudget,
      use_campaign_budget,
      metaStatus: rawMetaStatus,
      status: rawStatus,
      // Budget & schedule fields
      budgetType: rawBudgetType,
      budget_type,
      dailyBudget: rawDailyBudget,
      daily_budget,
      lifetimeBudget: rawLifetimeBudget,
      lifetime_budget,
      budgetUnit: rawBudgetUnit,
      budget_unit,
      currency: rawCurrency,
      bidStrategy,
      bid_strategy,
      bidAmount,
      bid_amount,
      startTime,
      start_time,
      startDate,
      endTime,
      end_time,
      endDate,
      durationDays,
      duration_days,
      // Optimization & delivery
      optimizationGoal,
      optimization_goal,
      billingEvent,
      billing_event,
      destinationType,
      destination_type,
      promotedObject,
      promoted_object,
      attributionSpec,
      attribution_spec,
      pacingType,
      pacing_type,
      trackingSpecs,
      tracking_specs,
      // Targeting & audience (supports nested `targeting` object OR flat fields)
      targeting: rawTargetingInput,
      geoLocations,
      geo_locations,
      countries,
      regions,
      cities,
      zips,
      latitude,
      longitude,
      radius,
      distanceUnit,
      ageMin,
      age_min,
      ageMax,
      age_max,
      genders,
      interests,
      behaviors,
      locales,
      publisherPlatforms,
      publisher_platforms,
      facebookPositions,
      facebook_positions,
      instagramPositions,
      instagram_positions,
      devicePlatforms,
      device_platforms,
      customAudiences,
      custom_audiences,
      excludedCustomAudiences,
      excluded_custom_audiences,
      advantageAudience,
      advantage_audience,
      // Creative & Call To Action
      callToAction,
      call_to_action,
      ctaType,
      cta_type,
      ctaLink,
      cta_link,
      websiteUrl,
      website_url,
      rawCreative,
      // Utility flags
      dryRun = false,
      dry_run = false,
    } = body;

    const offerIdInput = String(rawOfferId ?? offer_id ?? '').trim();
    const overrideMetaPost = String(explicitMetaPostId ?? meta_post_id ?? '').trim();
    const spIdOverride = String(socialPostId ?? social_post_id ?? '').trim();
    const isDryRun = Boolean(dryRun || dry_run);

    if (!offerIdInput && !overrideMetaPost && !spIdOverride) {
      return corsJson(
        {
          success: false,
          message: 'offerId is required to look up the Meta post ID for boosting (or pass metaPostId / socialPostId directly).',
        },
        { status: 400 }
      );
    }

    // Optional storeName resolution for third-party callers
    let storeIdFromName = '';
    const storeNameInput = String(bodyStoreName || bodyStoreNameSnake || '').trim();
    if (!bodyStoreUserId && !bodyStoreId && !bodyUserId && storeNameInput) {
      const storeByName: any = await User.findOne({
        $or: [
          { storeName: new RegExp(`^${storeNameInput}$`, 'i') },
          { username: new RegExp(`^${storeNameInput}$`, 'i') },
        ],
      })
        .select('_id')
        .lean()
        .catch(() => null);
      if (storeByName?._id) storeIdFromName = String(storeByName._id);
    }

    // 1. Resolve Offer document
    let offerDoc: any = null;
    if (offerIdInput) {
      const offerQuery = mongoose.Types.ObjectId.isValid(offerIdInput)
        ? { $or: [{ _id: offerIdInput }, { offerId: offerIdInput }] }
        : { offerId: offerIdInput };
      offerDoc = await Offer.findOne(offerQuery).lean().catch(() => null);
    }

    const effectiveOfferId = offerDoc?.offerId || offerIdInput || 'DIRECT';

    // Determine target channels
    let targetChannels: ('facebook' | 'instagram')[] = [];
    if (Array.isArray(rawChannels) && rawChannels.length > 0) {
      targetChannels = rawChannels
        .map((c: string) => String(c).toLowerCase().trim())
        .filter((c): c is 'facebook' | 'instagram' => c === 'facebook' || c === 'instagram');
    } else if (rawChannel) {
      const ch = String(rawChannel).toLowerCase().trim();
      if (ch === 'both' || ch === 'all') {
        targetChannels = ['facebook', 'instagram'];
      } else if (ch === 'facebook' || ch === 'instagram') {
        targetChannels = [ch];
      } else {
        return corsJson(
          { success: false, message: `Invalid channel '${rawChannel}'. Supported: facebook, instagram, both.` },
          { status: 400 }
        );
      }
    } else {
      // Auto-detect which channel(s) have a real Meta post ID for this offerId
      const [fbCheck, igCheck] = await Promise.all([
        findMetaPostForOffer(offerDoc, effectiveOfferId, 'facebook', spIdOverride),
        findMetaPostForOffer(offerDoc, effectiveOfferId, 'instagram', spIdOverride),
      ]);
      if (fbCheck.metaPostId) targetChannels.push('facebook');
      if (igCheck.metaPostId) targetChannels.push('instagram');
      if (targetChannels.length === 0) {
        // Default to facebook so error message explains clearly
        targetChannels = ['facebook'];
      }
    }

    if (targetChannels.length === 0) {
      return corsJson(
        { success: false, message: 'No valid channel specified (facebook or instagram).' },
        { status: 400 }
      );
    }

    // 2. Resolve budget & schedule (accepts `dailyBudget`, `lifetimeBudget`, or generic `budget`; defaults to $10/day when omitted on dryRun)
    const budgetType: 'daily' | 'lifetime' =
      (rawBudgetType || budget_type || (rawLifetimeBudget != null || lifetime_budget != null ? 'lifetime' : 'daily')) === 'lifetime'
        ? 'lifetime'
        : 'daily';
    const budgetUnit: 'major' | 'minor' = (rawBudgetUnit || budget_unit || 'major') === 'minor' ? 'minor' : 'major';
    const dailyBudgetVal = rawDailyBudget ?? daily_budget ?? (budgetType === 'daily' ? genericBudget : undefined);
    const lifetimeBudgetVal = rawLifetimeBudget ?? lifetime_budget ?? (budgetType === 'lifetime' ? genericBudget : undefined);
    let dailyBudget = dailyBudgetVal != null && dailyBudgetVal !== '' ? Number(dailyBudgetVal) : null;
    let lifetimeBudget = lifetimeBudgetVal != null && lifetimeBudgetVal !== '' ? Number(lifetimeBudgetVal) : null;

    if (budgetType === 'daily' && (dailyBudget == null || isNaN(dailyBudget) || dailyBudget <= 0)) {
      if (isDryRun) {
        dailyBudget = 10;
      } else {
        return corsJson(
          { success: false, message: 'A positive dailyBudget (or budget) is required when budgetType is "daily".' },
          { status: 400 }
        );
      }
    }
    if (budgetType === 'lifetime' && (lifetimeBudget == null || isNaN(lifetimeBudget) || lifetimeBudget <= 0)) {
      return corsJson(
        { success: false, message: 'A positive lifetimeBudget is required when budgetType is "lifetime".' },
        { status: 400 }
      );
    }

    const startTimeInput = startTime || start_time || startDate;
    const endTimeInput = endTime || end_time || endDate;
    const durationVal = durationDays ?? duration_days;

    let parsedStartTime: Date | null = startTimeInput ? new Date(startTimeInput) : null;
    if (parsedStartTime && isNaN(parsedStartTime.getTime())) parsedStartTime = null;

    let parsedEndTime: Date | null = endTimeInput ? new Date(endTimeInput) : null;
    if (parsedEndTime && isNaN(parsedEndTime.getTime())) parsedEndTime = null;

    const parsedDurationDays = durationVal != null && !isNaN(Number(durationVal)) && Number(durationVal) > 0
      ? Number(durationVal)
      : null;

    if (!parsedEndTime && parsedDurationDays) {
      const base = parsedStartTime || new Date();
      parsedEndTime = new Date(base.getTime() + parsedDurationDays * 24 * 60 * 60 * 1000);
    }

    if (budgetType === 'lifetime' && !parsedEndTime) {
      return corsJson(
        { success: false, message: 'endTime (or durationDays) is required by Meta when budgetType is "lifetime".' },
        { status: 400 }
      );
    }

    // 3. Resolve Meta Status (ACTIVE or PAUSED; default PAUSED for safety)
    const statusCandidate = String(rawMetaStatus || rawStatus || 'PAUSED').toUpperCase().trim();
    const metaStatus: 'ACTIVE' | 'PAUSED' = statusCandidate === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';

    // 4. Resolve Targeting spec (merge flat + nested `targeting`)
    const tObj = rawTargetingInput && typeof rawTargetingInput === 'object' ? rawTargetingInput : {};
    const builtTargeting = buildMetaTargeting({
      rawTargeting: tObj.geo_locations ? tObj : undefined,
      geoLocations: geoLocations || geo_locations || tObj.geoLocations || tObj.geo_locations,
      countries: countries ?? tObj.countries,
      regions: regions ?? tObj.regions,
      cities: cities ?? tObj.cities,
      zips: zips ?? tObj.zips,
      latitude: latitude ?? tObj.latitude,
      longitude: longitude ?? tObj.longitude,
      radius: radius ?? tObj.radius,
      distanceUnit: distanceUnit ?? tObj.distanceUnit,
      ageMin: ageMin ?? age_min ?? tObj.ageMin ?? tObj.age_min,
      ageMax: ageMax ?? age_max ?? tObj.ageMax ?? tObj.age_max,
      genders: genders ?? tObj.genders,
      interests: interests ?? tObj.interests,
      behaviors: behaviors ?? tObj.behaviors,
      locales: locales ?? tObj.locales,
      publisherPlatforms: publisherPlatforms ?? publisher_platforms ?? tObj.publisherPlatforms ?? tObj.publisher_platforms,
      facebookPositions: facebookPositions ?? facebook_positions ?? tObj.facebookPositions ?? tObj.facebook_positions,
      instagramPositions: instagramPositions ?? instagram_positions ?? tObj.instagramPositions ?? tObj.instagram_positions,
      devicePlatforms: devicePlatforms ?? device_platforms ?? tObj.devicePlatforms ?? tObj.device_platforms,
      customAudiences: customAudiences ?? custom_audiences ?? tObj.customAudiences ?? tObj.custom_audiences,
      excludedCustomAudiences:
        excludedCustomAudiences ??
        excluded_custom_audiences ??
        tObj.excludedCustomAudiences ??
        tObj.excluded_custom_audiences,
      advantageAudience: advantageAudience ?? advantage_audience ?? tObj.advantageAudience,
    });

    // 5. Resolve Call To Action
    const resolvedCtaObj =
      callToAction || call_to_action
        ? {
            ...(callToAction || call_to_action),
            ...(ctaLink || cta_link || websiteUrl || website_url
              ? { link: ctaLink || cta_link || websiteUrl || website_url }
              : {}),
          }
        : ctaType || cta_type
        ? {
            type: String(ctaType || cta_type).toUpperCase().trim(),
            link: ctaLink || cta_link || websiteUrl || website_url || undefined,
          }
        : null;

    const resolvedSpecialCats = Array.isArray(specialAdCategories || special_ad_categories)
      ? (specialAdCategories || special_ad_categories).map((s: any) => String(s).toUpperCase().trim()).filter(Boolean)
      : [];

    // 6. Execute per channel
    const results: any[] = [];
    let anySuccess = false;
    let hasMetaError = false;

    for (const ch of targetChannels) {
      // Find Meta post ID
      let resolvedMetaPostId: string | null = null;
      let linkedSocialPost: any = null;
      let lookupReason: string | undefined;
      let originalMetaError: any = null;

      if (overrideMetaPost && targetChannels.length === 1) {
        if (isFakePlaceholderPostId(overrideMetaPost)) {
          lookupReason = `Provided metaPostId '${overrideMetaPost}' looks like a placeholder ID, not a real Meta post ID.`;
        } else {
          resolvedMetaPostId = overrideMetaPost;
        }
      } else {
        const lookup = await findMetaPostForOffer(offerDoc, effectiveOfferId, ch, spIdOverride);
        resolvedMetaPostId = lookup.metaPostId;
        linkedSocialPost = lookup.socialPost;
        lookupReason = lookup.reason;
        originalMetaError = lookup.originalMetaError;
      }

      // Resolve store user & Meta credentials
      const storeUserIdCandidate =
        bodyStoreUserId ||
        bodyStoreId ||
        storeIdFromName ||
        bodyUserId ||
        offerDoc?.storeUserId ||
        linkedSocialPost?.storeUserId ||
        auth?.userId;

      const creds = await resolveStoreMetaCredentials(storeUserIdCandidate, {
        adAccountId: overrideAdAccountId || ad_account_id,
        accessToken: overrideAccessToken || access_token,
        facebookPageId: overrideFbPageId,
        instagramBusinessId: overrideIgBizId,
        currency: rawCurrency,
      });

      const resolvedStoreObjId =
        (creds.storeUserId && mongoose.Types.ObjectId.isValid(creds.storeUserId)
          ? new mongoose.Types.ObjectId(creds.storeUserId)
          : null) ||
        (offerDoc?.storeUserId ? new mongoose.Types.ObjectId(String(offerDoc.storeUserId)) : null) ||
        (linkedSocialPost?.storeUserId ? new mongoose.Types.ObjectId(String(linkedSocialPost.storeUserId)) : null) ||
        (auth?.userId && mongoose.Types.ObjectId.isValid(auth.userId)
          ? new mongoose.Types.ObjectId(auth.userId)
          : new mongoose.Types.ObjectId());

      const finalCurrency = (rawCurrency || creds.metaCurrency || 'USD').toUpperCase();
      const finalCampaignName = String(
        campaignName ||
          campaign_name ||
          `${offerDoc?.offerName || `Offer ${effectiveOfferId}`} - ${ch.toUpperCase()} Boost`
      ).trim();

      const boostId = generateBoostId();

      // If no real Meta post ID was found, record failure & return exact error
      if (!resolvedMetaPostId) {
        const metaErr = formatMetaError(
          lookupReason || `Meta ${ch} post ID not found for offerId '${effectiveOfferId}'`,
          'lookup_meta_post_id'
        );

        const failedBoost = await PostBoost.create({
          boostId,
          storeUserId: resolvedStoreObjId,
          offerId: effectiveOfferId,
          offerRef: offerDoc?._id || null,
          offerName: offerDoc?.offerName || '',
          socialPostId: linkedSocialPost?._id || null,
          channel: ch,
          metaPostId: null,
          adAccountId: normalizeAdAccountId(creds.adAccountId),
          campaignName: finalCampaignName,
          objective,
          buyingType: buyingType || buying_type || 'AUCTION',
          optimizationGoal: optimizationGoal || optimization_goal || 'POST_ENGAGEMENT',
          billingEvent: billingEvent || billing_event || 'IMPRESSIONS',
          destinationType: destinationType || destination_type || '',
          budgetType,
          dailyBudget,
          lifetimeBudget,
          budgetUnit,
          currency: finalCurrency,
          useCampaignBudget: Boolean(useCampaignBudget || use_campaign_budget),
          bidStrategy: bidStrategy || bid_strategy || 'LOWEST_COST_WITHOUT_CAP',
          bidAmount: bidAmount ?? bid_amount ?? null,
          startTime: parsedStartTime,
          endTime: parsedEndTime,
          durationDays: parsedDurationDays,
          status: 'failed',
          metaStatus,
          specialAdCategories: resolvedSpecialCats,
          targeting: builtTargeting,
          callToAction: resolvedCtaObj,
          promotedObject: promotedObject || promoted_object || null,
          attributionSpec: attributionSpec || attribution_spec || null,
          trackingSpecs: trackingSpecs || tracking_specs || null,
          pacingType: pacingType || pacing_type || undefined,
          advantageAudience: typeof (advantageAudience ?? advantage_audience) === 'boolean' ? Boolean(advantageAudience ?? advantage_audience) : true,
          dryRun: isDryRun,
          failedStep: 'lookup_meta_post_id',
          errorMessage: metaErr.message,
          metaError: originalMetaError ? { ...metaErr, originalPublishError: originalMetaError } : metaErr,
          createdBy: auth?.userId && mongoose.Types.ObjectId.isValid(auth.userId) ? new mongoose.Types.ObjectId(auth.userId) : null,
          createdByRole: auth?.role || null,
        });

        hasMetaError = true;
        results.push({
          success: false,
          boostId: failedBoost.boostId,
          id: String(failedBoost._id),
          offerId: effectiveOfferId,
          channel: ch,
          metaPostId: null,
          adAccountId: failedBoost.adAccountId,
          status: 'failed',
          failedStep: 'lookup_meta_post_id',
          error: metaErr.message,
          metaError: failedBoost.metaError,
        });
        continue;
      }

      // Push boost to Meta Marketing API
      const execResult = await pushMetaPostBoost(
        {
          adAccountId: creds.adAccountId,
          accessToken: creds.metaAdsAccessToken,
          channel: ch,
          metaPostId: resolvedMetaPostId,
          facebookPageId: creds.facebookPageId,
          instagramBusinessId: creds.instagramBusinessId,
          campaignName: finalCampaignName,
          objective,
          buyingType: buyingType || buying_type || 'AUCTION',
          specialAdCategories: resolvedSpecialCats,
          metaStatus,
          budgetType,
          dailyBudget,
          lifetimeBudget,
          budgetUnit,
          useCampaignBudget: Boolean(useCampaignBudget || use_campaign_budget),
          optimizationGoal: optimizationGoal || optimization_goal || 'POST_ENGAGEMENT',
          billingEvent: billingEvent || billing_event || 'IMPRESSIONS',
          destinationType: destinationType || destination_type || undefined,
          bidStrategy: bidStrategy || bid_strategy || 'LOWEST_COST_WITHOUT_CAP',
          bidAmount: bidAmount ?? bid_amount ?? null,
          startTime: parsedStartTime,
          endTime: parsedEndTime,
          targeting: builtTargeting,
          callToAction: resolvedCtaObj,
          promotedObject: promotedObject || promoted_object || null,
          attributionSpec: attributionSpec || attribution_spec || null,
          trackingSpecs: trackingSpecs || tracking_specs || null,
          pacingType: pacingType || pacing_type || null,
          rawCreative: rawCreative || null,
          dryRun: isDryRun,
        },
        finalCurrency
      );

      const finalStatus = execResult.success
        ? isDryRun
          ? 'dry_run'
          : metaStatus === 'ACTIVE'
          ? 'active'
          : 'paused'
        : 'failed';

      if (execResult.success) anySuccess = true;
      else hasMetaError = true;

      const boostDoc = await PostBoost.create({
        boostId,
        storeUserId: resolvedStoreObjId,
        offerId: effectiveOfferId,
        offerRef: offerDoc?._id || null,
        offerName: offerDoc?.offerName || '',
        socialPostId: linkedSocialPost?._id || null,
        channel: ch,
        metaPostId: resolvedMetaPostId,
        adAccountId: normalizeAdAccountId(creds.adAccountId),
        campaignName: finalCampaignName,
        objective,
        buyingType: buyingType || buying_type || 'AUCTION',
        optimizationGoal: optimizationGoal || optimization_goal || 'POST_ENGAGEMENT',
        billingEvent: billingEvent || billing_event || 'IMPRESSIONS',
        destinationType: destinationType || destination_type || '',
        budgetType,
        dailyBudget,
        lifetimeBudget,
        budgetUnit,
        currency: finalCurrency,
        useCampaignBudget: Boolean(useCampaignBudget || use_campaign_budget),
        bidStrategy: bidStrategy || bid_strategy || 'LOWEST_COST_WITHOUT_CAP',
        bidAmount: bidAmount ?? bid_amount ?? null,
        startTime: parsedStartTime,
        endTime: parsedEndTime,
        durationDays: parsedDurationDays,
        status: finalStatus,
        metaStatus,
        specialAdCategories: resolvedSpecialCats,
        targeting: builtTargeting,
        callToAction: resolvedCtaObj,
        promotedObject: promotedObject || promoted_object || null,
        attributionSpec: attributionSpec || attribution_spec || null,
        trackingSpecs: trackingSpecs || tracking_specs || null,
        pacingType: pacingType || pacing_type || undefined,
        advantageAudience: typeof (advantageAudience ?? advantage_audience) === 'boolean' ? Boolean(advantageAudience ?? advantage_audience) : true,
        dryRun: isDryRun,
        metaCampaignId: execResult.metaCampaignId || null,
        metaAdSetId: execResult.metaAdSetId || null,
        metaCreativeId: execResult.metaCreativeId || null,
        metaAdId: execResult.metaAdId || null,
        metaRawResponse: execResult.rawResponses || null,
        metaError: execResult.metaError || null,
        failedStep: execResult.failedStep || null,
        errorMessage: execResult.error || null,
        createdBy: auth?.userId && mongoose.Types.ObjectId.isValid(auth.userId) ? new mongoose.Types.ObjectId(auth.userId) : null,
        createdByRole: auth?.role || null,
        externalSource: externalSource || external_source || (auth.authType === 'api_key' ? 'third_party_api' : 'platform'),
        externalReferenceId: externalReferenceId || external_reference_id || null,
      });

      results.push({
        success: execResult.success,
        dryRun: isDryRun,
        boostId: boostDoc.boostId,
        id: String(boostDoc._id),
        offerId: effectiveOfferId,
        offerName: offerDoc?.offerName || '',
        storeUserId: String(resolvedStoreObjId),
        storeName: creds.storeName || '',
        channel: ch,
        metaPostId: resolvedMetaPostId,
        adAccountId: boostDoc.adAccountId,
        campaignName: finalCampaignName,
        status: finalStatus,
        metaIds: {
          campaignId: execResult.metaCampaignId || null,
          adSetId: execResult.metaAdSetId || null,
          creativeId: execResult.metaCreativeId || null,
          adId: execResult.metaAdId || null,
        },
        failedStep: execResult.failedStep || null,
        error: execResult.error || null,
        metaError: execResult.metaError || null,
        ...(isDryRun ? { payloadPreview: execResult.payloads } : {}),
        metaResponse: execResult.rawResponses,
      });
    }

    // Single-channel flat response for easy API consumption, with `results` array always included
    const primary = results[0];
    const allFailed = !anySuccess && hasMetaError;
    const httpStatus = allFailed ? (primary?.failedStep === 'lookup_meta_post_id' ? 404 : 502) : isDryRun ? 200 : 201;

    return corsJson(
      {
        success: !allFailed,
        partialSuccess: anySuccess && hasMetaError,
        dryRun: isDryRun,
        message: allFailed
          ? primary?.error || 'Failed to boost post on Meta'
          : isDryRun
          ? 'Dry run succeeded: offerId resolved to Meta post ID and payloads are ready.'
          : anySuccess && hasMetaError
          ? 'Boost succeeded on some channels and failed on others. Check results[].metaError.'
          : 'Post boost pushed to Meta Ads Manager successfully!',
        boostId: primary?.boostId,
        offerId: effectiveOfferId,
        channel: primary?.channel,
        metaPostId: primary?.metaPostId,
        adAccountId: primary?.adAccountId,
        status: primary?.status,
        metaIds: primary?.metaIds,
        failedStep: primary?.failedStep || null,
        error: primary?.error || null,
        metaError: primary?.metaError || null,
        externalSource: externalSource || external_source || (auth.authType === 'api_key' ? 'third_party_api' : 'platform'),
        externalReferenceId: externalReferenceId || external_reference_id || null,
        ...(isDryRun ? { payloadPreview: primary?.payloadPreview } : {}),
        results,
      },
      { status: httpStatus }
    );
  } catch (error: any) {
    console.error('[POST /api/social/boost] Error:', error);
    return corsJson(
      {
        success: false,
        message: error?.message || 'Internal error processing post boost',
        error: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
