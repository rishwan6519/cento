import mongoose from 'mongoose';
import User from '@/models/User';
import Offer from '@/models/Offer';

export const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v20.0';
export const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;

export interface StructuredMetaError {
  step: string;
  httpStatus?: number;
  code?: number | string;
  errorSubcode?: number | string;
  type?: string;
  message: string;
  errorUserTitle?: string;
  errorUserMsg?: string;
  fbtraceId?: string;
  raw?: any;
}

export interface MetaPublishResult {
  success: boolean;
  postId?: string | null;
  error?: string;
  metaError?: StructuredMetaError | null;
  raw?: any;
}

export interface StoreMetaCredentials {
  storeUserDoc: any | null;
  storeUserId: string;
  storeName: string;
  facebookPageId: string;
  facebookPageName: string;
  facebookPageAccessToken: string;
  instagramBusinessId: string;
  instagramUsername: string;
  adAccountId: string;
  metaAdsAccessToken: string;
  metaCurrency: string;
}

export function isFakePlaceholderPostId(postId?: string | null): boolean {
  if (!postId) return true;
  const trimmed = String(postId).trim();
  if (!trimmed) return true;
  return /^(fb|ig)_\d{10,16}$/i.test(trimmed);
}

export function normalizeAdAccountId(raw?: string | null): string {
  if (!raw) return '';
  const clean = String(raw).trim();
  if (!clean) return '';
  return clean.startsWith('act_') ? clean : `act_${clean}`;
}

export function formatMetaError(
  rawDataOrError: any,
  step: string,
  httpStatus?: number
): StructuredMetaError {
  const errObj = rawDataOrError?.error || rawDataOrError;
  if (typeof errObj === 'string') {
    return {
      step,
      httpStatus,
      message: errObj,
      raw: rawDataOrError,
    };
  }
  return {
    step,
    httpStatus,
    code: errObj?.code,
    errorSubcode: errObj?.error_subcode ?? errObj?.errorSubcode,
    type: errObj?.type,
    message:
      errObj?.error_user_msg ||
      errObj?.message ||
      (typeof rawDataOrError === 'object' ? JSON.stringify(rawDataOrError) : String(rawDataOrError)),
    errorUserTitle: errObj?.error_user_title ?? errObj?.errorUserTitle,
    errorUserMsg: errObj?.error_user_msg ?? errObj?.errorUserMsg,
    fbtraceId: errObj?.fbtrace_id ?? errObj?.fbtraceId,
    raw: rawDataOrError,
  };
}

export async function resolvePageToken(pageId: string, token: string): Promise<string> {
  if (!pageId || !token) return token;
  try {
    const res = await fetch(`${GRAPH_API_BASE}/${pageId}?fields=access_token&access_token=${encodeURIComponent(token)}`);
    const data = await res.json();
    if (data?.access_token) {
      return data.access_token;
    }
  } catch {
    // ignore and keep original token
  }
  return token;
}

export async function resolveStoreMetaCredentials(
  storeUserIdOrDoc?: any,
  overrides?: {
    adAccountId?: string;
    accessToken?: string;
    facebookPageId?: string;
    instagramBusinessId?: string;
    currency?: string;
  }
): Promise<StoreMetaCredentials> {
  let doc: any = null;
  if (storeUserIdOrDoc && typeof storeUserIdOrDoc === 'object' && storeUserIdOrDoc._id) {
    doc = storeUserIdOrDoc;
  } else if (storeUserIdOrDoc && mongoose.Types.ObjectId.isValid(String(storeUserIdOrDoc).trim())) {
    doc = await User.findById(String(storeUserIdOrDoc).trim()).lean();
  }

  // If doc is an account_admin/admin without its own social credentials, try its managed store
  if (
    doc &&
    !doc.socialCredentials?.facebookPageAccessToken &&
    !doc.socialCredentials?.adAccountId &&
    (doc.role === 'account_admin' || doc.role === 'admin')
  ) {
    const managedStore = await User.findOne({
      $or: [
        { controllerId: doc._id },
        { createdBy: doc._id },
        ...(doc.customerId ? [{ customerId: doc.customerId }] : []),
      ],
      $and: [
        {
          $or: [
            { 'socialCredentials.facebookPageAccessToken': { $exists: true, $ne: '' } },
            { 'socialCredentials.adAccountId': { $exists: true, $ne: '' } },
            { 'socialCredentials.facebookPageId': { $exists: true, $ne: '' } },
          ],
        },
      ],
    }).lean();
    if (managedStore) {
      doc = managedStore;
    }
  }

  const sc = doc?.socialCredentials || {};
  const fbToken =
    overrides?.accessToken?.trim() ||
    sc.facebookPageAccessToken ||
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    '';

  const adsToken =
    overrides?.accessToken?.trim() ||
    sc.metaAdsAccessToken ||
    process.env.META_ADS_ACCESS_TOKEN ||
    sc.facebookPageAccessToken ||
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN ||
    '';

  const adAccountId = normalizeAdAccountId(
    overrides?.adAccountId ||
      sc.adAccountId ||
      process.env.META_AD_ACCOUNT_ID ||
      process.env.FACEBOOK_AD_ACCOUNT_ID ||
      ''
  );

  return {
    storeUserDoc: doc,
    storeUserId: doc?._id ? String(doc._id) : storeUserIdOrDoc ? String(storeUserIdOrDoc) : '',
    storeName: doc?.storeName || doc?.username || '',
    facebookPageId: overrides?.facebookPageId?.trim() || sc.facebookPageId || process.env.FACEBOOK_PAGE_ID || '',
    facebookPageName: sc.facebookPageName || doc?.storeName || 'Facebook Page',
    facebookPageAccessToken: fbToken,
    instagramBusinessId:
      overrides?.instagramBusinessId?.trim() ||
      sc.instagramBusinessId ||
      process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID ||
      '',
    instagramUsername: sc.instagramUsername || doc?.storeName || 'Instagram Account',
    adAccountId,
    metaAdsAccessToken: adsToken,
    metaCurrency: (overrides?.currency || sc.metaCurrency || process.env.META_DEFAULT_CURRENCY || 'USD').toUpperCase(),
  };
}

export async function publishToFacebookLive(
  pageId: string,
  accessToken: string,
  mediaUrl: string,
  message: string,
  mediaType?: 'video' | 'image' | 'none'
): Promise<MetaPublishResult> {
  try {
    if (!pageId || !accessToken) {
      const metaError = formatMetaError(
        'Missing Facebook Page ID or Access Token in store configuration',
        'facebook_publish_config'
      );
      return { success: false, postId: null, error: metaError.message, metaError };
    }

    let tokenToUse = accessToken;
    let targetId = pageId;
    const isHttpMedia = !!mediaUrl && (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://'));
    const inferredType =
      mediaType ||
      (!isHttpMedia
        ? 'none'
        : /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(mediaUrl)
        ? 'image'
        : 'video');

    const postToFb = async (endpointId: string, tok: string) => {
      if (isHttpMedia && inferredType === 'video') {
        const res = await fetch(`${GRAPH_API_BASE}/${endpointId}/videos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file_url: mediaUrl, description: message, access_token: tok }),
        });
        return { status: res.status, data: await res.json() };
      } else if (isHttpMedia && inferredType === 'image') {
        const res = await fetch(`${GRAPH_API_BASE}/${endpointId}/photos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: mediaUrl, caption: message, access_token: tok }),
        });
        return { status: res.status, data: await res.json() };
      } else {
        const res = await fetch(`${GRAPH_API_BASE}/${endpointId}/feed`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, access_token: tok }),
        });
        return { status: res.status, data: await res.json() };
      }
    };

    let attempt = await postToFb(targetId, tokenToUse);
    let data = attempt.data;
    if (data?.id) {
      return { success: true, postId: String(data.post_id || data.id), raw: data };
    }

    if (
      data?.error?.message?.includes('global id') ||
      data?.error?.code === 100 ||
      data?.error?.code === 200 ||
      data?.error?.message?.toLowerCase().includes('permission')
    ) {
      const meAttempt = await postToFb('me', tokenToUse);
      if (meAttempt.data?.id) {
        return { success: true, postId: String(meAttempt.data.post_id || meAttempt.data.id), raw: meAttempt.data };
      }

      try {
        const accRes = await fetch(`${GRAPH_API_BASE}/me/accounts?access_token=${encodeURIComponent(tokenToUse)}`);
        const accData = await accRes.json();
        if (Array.isArray(accData?.data) && accData.data.length > 0) {
          const matched = accData.data.find((p: any) => p.id === targetId) || accData.data[0];
          if (matched?.access_token) {
            tokenToUse = matched.access_token;
            targetId = matched.id;
            const retryTarget = await postToFb(targetId, tokenToUse);
            if (retryTarget.data?.id) {
              return { success: true, postId: String(retryTarget.data.post_id || retryTarget.data.id), raw: retryTarget.data };
            }
            const retryMe = await postToFb('me', tokenToUse);
            if (retryMe.data?.id) {
              return { success: true, postId: String(retryMe.data.post_id || retryMe.data.id), raw: retryMe.data };
            }
            attempt = retryTarget;
            data = retryTarget.data;
          }
        }
      } catch {
        // ignore fallback error
      }

      const resolved = await resolvePageToken(targetId, tokenToUse);
      if (resolved && resolved !== tokenToUse) {
        tokenToUse = resolved;
        const retryResolved = await postToFb(targetId, tokenToUse);
        if (retryResolved.data?.id) {
          return { success: true, postId: String(retryResolved.data.post_id || retryResolved.data.id), raw: retryResolved.data };
        }
        attempt = retryResolved;
        data = retryResolved.data;
      }
    }

    const metaError = formatMetaError(data, 'facebook_publish', attempt.status);
    return {
      success: false,
      postId: null,
      error: metaError.message,
      metaError,
      raw: data,
    };
  } catch (err: any) {
    const metaError = formatMetaError(err?.message || String(err), 'facebook_publish_exception');
    return { success: false, postId: null, error: metaError.message, metaError };
  }
}

export async function publishToInstagramLive(
  igUserId: string,
  accessToken: string,
  mediaUrl: string,
  caption: string,
  mediaType?: 'video' | 'image' | 'none',
  facebookPageId?: string
): Promise<MetaPublishResult> {
  try {
    if (!igUserId || !accessToken) {
      const metaError = formatMetaError(
        'Missing Instagram Business Account ID or Access Token in store configuration',
        'instagram_publish_config'
      );
      return { success: false, postId: null, error: metaError.message, metaError };
    }
    if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) {
      const metaError = formatMetaError(
        'Instagram requires a valid public image or video URL',
        'instagram_publish_validation'
      );
      return { success: false, postId: null, error: metaError.message, metaError };
    }

    const isImage =
      mediaType === 'image' || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(mediaUrl);

    let tokenToUse = accessToken;
    const containerPayload: Record<string, any> = isImage
      ? { image_url: mediaUrl, caption, access_token: tokenToUse }
      : { media_type: 'REELS', video_url: mediaUrl, caption, access_token: tokenToUse };

    const containerUrl = `${GRAPH_API_BASE}/${igUserId}/media`;
    let res = await fetch(containerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(containerPayload),
    });
    let data = await res.json();

    if (
      !data?.id &&
      (data?.error?.code === 100 ||
        data?.error?.code === 200 ||
        data?.error?.message?.toLowerCase().includes('permission'))
    ) {
      const pageIdToTry = facebookPageId || process.env.FACEBOOK_PAGE_ID || '';
      if (pageIdToTry) {
        const resolved = await resolvePageToken(pageIdToTry, tokenToUse);
        if (resolved && resolved !== tokenToUse) {
          tokenToUse = resolved;
          res = await fetch(containerUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...containerPayload, access_token: tokenToUse }),
          });
          data = await res.json();
        }
      }
    }

    if (!data?.id) {
      const metaError = formatMetaError(data, 'instagram_create_container', res.status);
      return { success: false, postId: null, error: metaError.message, metaError, raw: data };
    }

    const creationId = data.id;

    if (!isImage) {
      let isReady = false;
      let lastStatus = 'IN_PROGRESS';
      let lastStatusData: any = null;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const statusRes = await fetch(
          `${GRAPH_API_BASE}/${creationId}?fields=status_code,status&access_token=${encodeURIComponent(tokenToUse)}`
        );
        const statusData = await statusRes.json();
        lastStatusData = statusData;
        lastStatus = statusData?.status_code || statusData?.status || lastStatus;
        if (statusData?.status_code === 'FINISHED') {
          isReady = true;
          break;
        }
        if (statusData?.status_code === 'ERROR') {
          const metaError = formatMetaError(
            statusData?.status || statusData || 'Instagram media container encoding failed',
            'instagram_media_encoding',
            statusRes.status
          );
          return { success: false, postId: null, error: metaError.message, metaError, raw: statusData };
        }
      }
      if (!isReady) {
        const metaError = formatMetaError(
          `Instagram media is still processing (${lastStatus}). Please retry shortly.`,
          'instagram_media_timeout'
        );
        return { success: false, postId: null, error: metaError.message, metaError, raw: lastStatusData };
      }
    }

    const publishRes = await fetch(`${GRAPH_API_BASE}/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: creationId, access_token: tokenToUse }),
    });
    const publishData = await publishRes.json();
    if (publishData?.id) {
      return { success: true, postId: String(publishData.id), raw: publishData };
    }

    const metaError = formatMetaError(publishData, 'instagram_media_publish', publishRes.status);
    return { success: false, postId: null, error: metaError.message, metaError, raw: publishData };
  } catch (err: any) {
    const metaError = formatMetaError(err?.message || String(err), 'instagram_publish_exception');
    return { success: false, postId: null, error: metaError.message, metaError };
  }
}

/**
 * Syncs Meta post ID & publish status onto the linked Offer document (non-fatal).
 */
export async function syncOfferMetaPost(params: {
  offerId?: string | null;
  offerRef?: any;
  channel: 'facebook' | 'instagram';
  metaPostId?: string | null;
  socialPostId?: any;
  status: string;
  publishedAt?: Date | null;
  errorMessage?: string | null;
}) {
  try {
    const { offerId, offerRef, channel, metaPostId, socialPostId, status, publishedAt, errorMessage } = params;
    let query: any = null;
    if (offerRef && mongoose.Types.ObjectId.isValid(String(offerRef))) {
      query = { _id: new mongoose.Types.ObjectId(String(offerRef)) };
    } else if (offerId) {
      const trimmed = String(offerId).trim();
      query = mongoose.Types.ObjectId.isValid(trimmed)
        ? { $or: [{ _id: trimmed }, { offerId: trimmed }] }
        : { offerId: trimmed };
    }
    if (!query) return;

    const cleanPostId = metaPostId && !isFakePlaceholderPostId(metaPostId) ? String(metaPostId).trim() : null;
    const setFields: Record<string, any> = {
      [`metaPosts.${channel}.status`]: status,
      [`metaPosts.${channel}.errorMessage`]: errorMessage || null,
    };
    if (socialPostId) {
      setFields[`metaPosts.${channel}.socialPostId`] = socialPostId;
    }
    if (publishedAt) {
      setFields[`metaPosts.${channel}.publishedAt`] = publishedAt;
    }
    if (cleanPostId) {
      setFields[`metaPosts.${channel}.postId`] = cleanPostId;
      setFields[channel === 'facebook' ? 'facebookPostId' : 'instagramPostId'] = cleanPostId;
    }

    await Offer.findOneAndUpdate(query, { $set: setFields });
  } catch (err) {
    console.warn('[syncOfferMetaPost] Warning:', err);
  }
}

export interface TargetingInput {
  rawTargeting?: Record<string, any>;
  geoLocations?: Record<string, any>;
  countries?: string[] | string;
  regions?: any[];
  cities?: any[];
  zips?: any[];
  latitude?: number;
  longitude?: number;
  radius?: number;
  distanceUnit?: 'kilometer' | 'mile';
  ageMin?: number;
  ageMax?: number;
  genders?: number[] | string;
  interests?: any[];
  behaviors?: any[];
  locales?: number[];
  publisherPlatforms?: string[] | string;
  facebookPositions?: string[] | string;
  instagramPositions?: string[] | string;
  devicePlatforms?: string[] | string;
  customAudiences?: any[];
  excludedCustomAudiences?: any[];
  advantageAudience?: boolean;
}

function toStringArray(val?: string[] | string): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  return String(val)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Builds a valid Meta Marketing API targeting spec from structured or flat fields.
 */
export function buildMetaTargeting(input: TargetingInput): Record<string, any> {
  if (input.rawTargeting && typeof input.rawTargeting === 'object' && Object.keys(input.rawTargeting).length > 0) {
    return input.rawTargeting;
  }

  const targeting: Record<string, any> = {};

  // Geo locations
  const geo: Record<string, any> = input.geoLocations ? { ...input.geoLocations } : {};
  const countries = toStringArray(input.countries).map((c) => c.toUpperCase());
  if (countries.length > 0) {
    geo.countries = countries;
  }
  if (Array.isArray(input.regions) && input.regions.length > 0) {
    geo.regions = input.regions.map((r) => (typeof r === 'string' ? { key: r } : r));
  }
  if (Array.isArray(input.cities) && input.cities.length > 0) {
    geo.cities = input.cities.map((c) => (typeof c === 'string' ? { key: c } : c));
  }
  if (Array.isArray(input.zips) && input.zips.length > 0) {
    geo.zips = input.zips.map((z) => (typeof z === 'string' ? { key: z } : z));
  }
  if (input.latitude != null && input.longitude != null) {
    geo.custom_locations = [
      ...(geo.custom_locations || []),
      {
        latitude: Number(input.latitude),
        longitude: Number(input.longitude),
        radius: Number(input.radius || 10),
        distance_unit: input.distanceUnit || 'kilometer',
      },
    ];
  }
  if (Object.keys(geo).length === 0) {
    geo.countries = ['US'];
  }
  targeting.geo_locations = geo;

  // Age
  const ageMin = Math.max(13, Math.min(65, Number(input.ageMin || 18)));
  const ageMax = Math.max(ageMin, Math.min(65, Number(input.ageMax || 65)));
  targeting.age_min = ageMin;
  targeting.age_max = ageMax;

  // Gender (Meta: 1 = male, 2 = female; omit or [1,2] for all)
  if (input.genders !== undefined && input.genders !== null && input.genders !== '') {
    if (Array.isArray(input.genders)) {
      const nums = input.genders.map(Number).filter((n) => n === 1 || n === 2);
      if (nums.length > 0) targeting.genders = nums;
    } else {
      const gStr = String(input.genders).toLowerCase().trim();
      if (gStr === 'male' || gStr === '1') targeting.genders = [1];
      else if (gStr === 'female' || gStr === '2') targeting.genders = [2];
    }
  }

  // Interests & Behaviors (flexible_spec)
  const flexEntry: Record<string, any> = {};
  if (Array.isArray(input.interests) && input.interests.length > 0) {
    flexEntry.interests = input.interests
      .map((i) => {
        if (typeof i === 'object' && i !== null && (i.id || i.name)) return i;
        const s = String(i).trim();
        if (!s) return null;
        return /^\d+$/.test(s) ? { id: s } : { name: s };
      })
      .filter(Boolean);
  }
  if (Array.isArray(input.behaviors) && input.behaviors.length > 0) {
    flexEntry.behaviors = input.behaviors
      .map((b) => (typeof b === 'object' && b !== null ? b : { id: String(b).trim() }))
      .filter(Boolean);
  }
  if (Object.keys(flexEntry).length > 0) {
    targeting.flexible_spec = [flexEntry];
  }

  // Locales
  if (Array.isArray(input.locales) && input.locales.length > 0) {
    targeting.locales = input.locales.map(Number).filter((n) => !isNaN(n));
  }

  // Placements
  const pubPlatforms = toStringArray(input.publisherPlatforms).map((p) => p.toLowerCase());
  if (pubPlatforms.length > 0) targeting.publisher_platforms = pubPlatforms;

  const fbPos = toStringArray(input.facebookPositions).map((p) => p.toLowerCase());
  if (fbPos.length > 0) targeting.facebook_positions = fbPos;

  const igPos = toStringArray(input.instagramPositions).map((p) => p.toLowerCase());
  if (igPos.length > 0) targeting.instagram_positions = igPos;

  const devPlatforms = toStringArray(input.devicePlatforms).map((p) => p.toLowerCase());
  if (devPlatforms.length > 0) targeting.device_platforms = devPlatforms;

  // Custom audiences
  if (Array.isArray(input.customAudiences) && input.customAudiences.length > 0) {
    targeting.custom_audiences = input.customAudiences.map((a) =>
      typeof a === 'object' && a !== null ? a : { id: String(a).trim() }
    );
  }
  if (Array.isArray(input.excludedCustomAudiences) && input.excludedCustomAudiences.length > 0) {
    targeting.excluded_custom_audiences = input.excludedCustomAudiences.map((a) =>
      typeof a === 'object' && a !== null ? a : { id: String(a).trim() }
    );
  }

  // Advantage+ audience flag (Meta v18+)
  if (typeof input.advantageAudience === 'boolean') {
    targeting.targeting_automation = {
      advantage_audience: input.advantageAudience ? 1 : 0,
    };
  }

  return targeting;
}

export interface MetaBoostParams {
  adAccountId: string;
  accessToken: string;
  channel: 'facebook' | 'instagram';
  metaPostId: string;
  facebookPageId?: string;
  instagramBusinessId?: string;
  campaignName: string;
  objective: string;
  buyingType?: string;
  specialAdCategories?: string[];
  metaStatus: 'ACTIVE' | 'PAUSED';
  budgetType: 'daily' | 'lifetime';
  dailyBudget?: number | null;
  lifetimeBudget?: number | null;
  budgetUnit?: 'major' | 'minor';
  useCampaignBudget?: boolean;
  optimizationGoal?: string;
  billingEvent?: string;
  destinationType?: string;
  bidStrategy?: string;
  bidAmount?: number | null;
  startTime?: Date | null;
  endTime?: Date | null;
  targeting: Record<string, any>;
  callToAction?: { type?: string; link?: string; value?: Record<string, any> } | null;
  promotedObject?: Record<string, any> | null;
  attributionSpec?: any[] | null;
  trackingSpecs?: any[] | null;
  pacingType?: string[] | null;
  rawCreative?: Record<string, any> | null;
  dryRun?: boolean;
}

export interface MetaBoostExecutionResult {
  success: boolean;
  dryRun?: boolean;
  failedStep?: string | null;
  error?: string | null;
  metaError?: StructuredMetaError | null;
  metaCampaignId?: string | null;
  metaAdSetId?: string | null;
  metaCreativeId?: string | null;
  metaAdId?: string | null;
  payloads: {
    campaign: Record<string, any>;
    adSet: Record<string, any>;
    creative: Record<string, any>;
    ad: Record<string, any>;
  };
  rawResponses: Record<string, any>;
}

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX']);

export function toMetaBudgetMinorUnits(
  amount: number,
  budgetUnit: 'major' | 'minor' = 'major',
  currency = 'USD'
): number {
  if (budgetUnit === 'minor' || ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase())) {
    return Math.round(amount);
  }
  return Math.round(amount * 100);
}

/**
 * Normalizes a Facebook post ID into `{pageId}_{postId}` object_story_id format.
 */
export function resolveObjectStoryId(metaPostId: string, pageId?: string): string {
  const clean = String(metaPostId || '').trim();
  if (!clean) return '';
  if (clean.includes('_')) return clean;
  if (pageId) return `${String(pageId).trim()}_${clean}`;
  return clean;
}

async function metaGraphPost(
  path: string,
  payload: Record<string, any>,
  accessToken: string,
  step: string
): Promise<{ ok: boolean; status: number; data: any; metaError?: StructuredMetaError }> {
  try {
    const url = `${GRAPH_API_BASE}/${path}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        access_token: accessToken,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.id) {
      return { ok: true, status: res.status, data };
    }
    return {
      ok: false,
      status: res.status,
      data,
      metaError: formatMetaError(data, step, res.status),
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      data: { error: err?.message || String(err) },
      metaError: formatMetaError(err?.message || String(err), step),
    };
  }
}

/**
 * Pushes a Post Boost through the 4 Meta Marketing API steps:
 *   1. Campaign  (/{adAccountId}/campaigns)
 *   2. Ad Set    (/{adAccountId}/adsets)
 *   3. Creative  (/{adAccountId}/adcreatives)
 *   4. Ad        (/{adAccountId}/ads)
 * Returns structured Meta errors on any failure step.
 */
export async function pushMetaPostBoost(
  params: MetaBoostParams,
  currency = 'USD'
): Promise<MetaBoostExecutionResult> {
  const adAccountId = normalizeAdAccountId(params.adAccountId);
  const accessToken = params.accessToken?.trim() || '';
  const rawResponses: Record<string, any> = {};

  // Build Campaign Payload
  const campaignPayload: Record<string, any> = {
    name: params.campaignName,
    objective: params.objective || 'OUTCOME_ENGAGEMENT',
    status: params.metaStatus || 'PAUSED',
    buying_type: params.buyingType || 'AUCTION',
    special_ad_categories: Array.isArray(params.specialAdCategories) ? params.specialAdCategories : [],
  };

  const budgetMinor =
    params.budgetType === 'lifetime'
      ? params.lifetimeBudget != null
        ? toMetaBudgetMinorUnits(params.lifetimeBudget, params.budgetUnit, currency)
        : undefined
      : params.dailyBudget != null
      ? toMetaBudgetMinorUnits(params.dailyBudget, params.budgetUnit, currency)
      : undefined;

  if (params.useCampaignBudget && budgetMinor != null) {
    if (params.budgetType === 'lifetime') {
      campaignPayload.lifetime_budget = budgetMinor;
    } else {
      campaignPayload.daily_budget = budgetMinor;
    }
    if (params.bidStrategy) {
      campaignPayload.bid_strategy = params.bidStrategy;
    }
  }

  // Build Ad Set Payload
  const adSetPayload: Record<string, any> = {
    name: `${params.campaignName} - AdSet`,
    campaign_id: '{{CAMPAIGN_ID}}',
    billing_event: params.billingEvent || 'IMPRESSIONS',
    optimization_goal: params.optimizationGoal || 'POST_ENGAGEMENT',
    status: params.metaStatus || 'PAUSED',
    targeting: params.targeting || { geo_locations: { countries: ['US'] } },
  };

  if (!params.useCampaignBudget && budgetMinor != null) {
    if (params.budgetType === 'lifetime') {
      adSetPayload.lifetime_budget = budgetMinor;
    } else {
      adSetPayload.daily_budget = budgetMinor;
    }
  }
  if (params.bidStrategy && !params.useCampaignBudget) {
    adSetPayload.bid_strategy = params.bidStrategy;
  }
  if (params.bidAmount != null && !isNaN(Number(params.bidAmount))) {
    adSetPayload.bid_amount = toMetaBudgetMinorUnits(Number(params.bidAmount), params.budgetUnit, currency);
  }
  if (params.startTime) {
    adSetPayload.start_time = new Date(params.startTime).toISOString();
  }
  if (params.endTime) {
    adSetPayload.end_time = new Date(params.endTime).toISOString();
  }
  if (params.destinationType) {
    adSetPayload.destination_type = params.destinationType;
  }
  if (params.promotedObject && Object.keys(params.promotedObject).length > 0) {
    adSetPayload.promoted_object = params.promotedObject;
  } else if (params.channel === 'facebook' && params.facebookPageId && !params.promotedObject) {
    // Only attach page_id promoted_object when appropriate for page-based engagement objectives
    if (params.optimizationGoal === 'PAGE_LIKES') {
      adSetPayload.promoted_object = { page_id: params.facebookPageId };
    }
  }
  if (Array.isArray(params.attributionSpec) && params.attributionSpec.length > 0) {
    adSetPayload.attribution_spec = params.attributionSpec;
  }
  if (Array.isArray(params.pacingType) && params.pacingType.length > 0) {
    adSetPayload.pacing_type = params.pacingType;
  }

  // Build Creative Payload
  let creativePayload: Record<string, any> = {
    name: `${params.campaignName} - Creative`,
  };

  if (params.rawCreative && Object.keys(params.rawCreative).length > 0) {
    creativePayload = { ...creativePayload, ...params.rawCreative };
  } else if (params.channel === 'instagram') {
    creativePayload.source_instagram_media_id = params.metaPostId;
    if (params.facebookPageId) {
      creativePayload.object_id = params.facebookPageId;
    }
    if (params.instagramBusinessId) {
      creativePayload.instagram_user_id = params.instagramBusinessId;
    }
  } else {
    creativePayload.object_story_id = resolveObjectStoryId(params.metaPostId, params.facebookPageId);
  }

  if (params.callToAction && params.callToAction.type && params.callToAction.type !== 'NO_BUTTON') {
    const ctaValue: Record<string, any> = params.callToAction.value
      ? { ...params.callToAction.value }
      : params.callToAction.link
      ? { link: params.callToAction.link }
      : {};
    creativePayload.call_to_action = {
      type: params.callToAction.type,
      ...(Object.keys(ctaValue).length > 0 ? { value: ctaValue } : {}),
    };
  }

  // Build Ad Payload
  const adPayload: Record<string, any> = {
    name: `${params.campaignName} - Ad`,
    adset_id: '{{ADSET_ID}}',
    creative: { creative_id: '{{CREATIVE_ID}}' },
    status: params.metaStatus || 'PAUSED',
    ...(Array.isArray(params.trackingSpecs) && params.trackingSpecs.length > 0
      ? { tracking_specs: params.trackingSpecs }
      : {}),
  };

  const payloads = {
    campaign: campaignPayload,
    adSet: adSetPayload,
    creative: creativePayload,
    ad: adPayload,
  };

  // Dry run: validate & preview without calling live Meta Ads API
  if (params.dryRun) {
    return {
      success: true,
      dryRun: true,
      payloads,
      rawResponses: { note: 'Dry run completed. No changes were pushed to Meta Ads Manager.' },
    };
  }

  if (!adAccountId) {
    const metaError = formatMetaError(
      'Missing Meta Ad Account ID. Configure socialCredentials.adAccountId for the store, pass adAccountId in request body, or set META_AD_ACCOUNT_ID.',
      'config_validation'
    );
    return { success: false, failedStep: 'config_validation', error: metaError.message, metaError, payloads, rawResponses };
  }
  if (!accessToken) {
    const metaError = formatMetaError(
      'Missing Meta Ads Access Token. Configure socialCredentials.metaAdsAccessToken / facebookPageAccessToken for the store, pass accessToken in request body, or set META_ADS_ACCESS_TOKEN.',
      'config_validation'
    );
    return { success: false, failedStep: 'config_validation', error: metaError.message, metaError, payloads, rawResponses };
  }

  // Step 1: Create Campaign
  const campRes = await metaGraphPost(`${adAccountId}/campaigns`, campaignPayload, accessToken, 'create_campaign');
  rawResponses.campaign = campRes.data;
  if (!campRes.ok) {
    return {
      success: false,
      failedStep: 'create_campaign',
      error: campRes.metaError?.message || 'Failed to create Meta campaign',
      metaError: campRes.metaError || null,
      payloads,
      rawResponses,
    };
  }
  const metaCampaignId = String(campRes.data.id);

  // Step 2: Create Ad Set
  const resolvedAdSetPayload = { ...adSetPayload, campaign_id: metaCampaignId };
  payloads.adSet = resolvedAdSetPayload;
  const adSetRes = await metaGraphPost(`${adAccountId}/adsets`, resolvedAdSetPayload, accessToken, 'create_adset');
  rawResponses.adSet = adSetRes.data;
  if (!adSetRes.ok) {
    return {
      success: false,
      failedStep: 'create_adset',
      error: adSetRes.metaError?.message || 'Failed to create Meta ad set',
      metaError: adSetRes.metaError || null,
      metaCampaignId,
      payloads,
      rawResponses,
    };
  }
  const metaAdSetId = String(adSetRes.data.id);

  // Step 3: Create Ad Creative
  const creativeRes = await metaGraphPost(`${adAccountId}/adcreatives`, creativePayload, accessToken, 'create_creative');
  rawResponses.creative = creativeRes.data;
  if (!creativeRes.ok) {
    return {
      success: false,
      failedStep: 'create_creative',
      error: creativeRes.metaError?.message || 'Failed to create Meta ad creative',
      metaError: creativeRes.metaError || null,
      metaCampaignId,
      metaAdSetId,
      payloads,
      rawResponses,
    };
  }
  const metaCreativeId = String(creativeRes.data.id);

  // Step 4: Create Ad
  const resolvedAdPayload = {
    ...adPayload,
    adset_id: metaAdSetId,
    creative: { creative_id: metaCreativeId },
  };
  payloads.ad = resolvedAdPayload;
  const adRes = await metaGraphPost(`${adAccountId}/ads`, resolvedAdPayload, accessToken, 'create_ad');
  rawResponses.ad = adRes.data;
  if (!adRes.ok) {
    return {
      success: false,
      failedStep: 'create_ad',
      error: adRes.metaError?.message || 'Failed to create Meta ad',
      metaError: adRes.metaError || null,
      metaCampaignId,
      metaAdSetId,
      metaCreativeId,
      payloads,
      rawResponses,
    };
  }
  const metaAdId = String(adRes.data.id);

  return {
    success: true,
    metaCampaignId,
    metaAdSetId,
    metaCreativeId,
    metaAdId,
    payloads,
    rawResponses,
  };
}

/**
 * Updates a Meta Campaign/AdSet status or budget on Meta Graph API.
 */
export async function updateMetaBoostEntity(
  entityId: string,
  accessToken: string,
  fields: Record<string, any>,
  step: string
): Promise<{ success: boolean; data?: any; error?: string; metaError?: StructuredMetaError }> {
  try {
    const res = await fetch(`${GRAPH_API_BASE}/${entityId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fields, access_token: accessToken }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && (data?.success === true || data?.id)) {
      return { success: true, data };
    }
    const metaError = formatMetaError(data, step, res.status);
    return { success: false, data, error: metaError.message, metaError };
  } catch (err: any) {
    const metaError = formatMetaError(err?.message || String(err), step);
    return { success: false, error: metaError.message, metaError };
  }
}

/**
 * Fetches live campaign status & insights summary from Meta Graph API.
 */
export async function fetchMetaCampaignInsights(
  campaignId: string,
  accessToken: string
): Promise<{ success: boolean; data?: any; error?: string; metaError?: StructuredMetaError }> {
  try {
    const fields = 'id,name,status,effective_status,objective,daily_budget,lifetime_budget,insights{impressions,reach,clicks,spend,cpc,cpm,ctr,actions}';
    const res = await fetch(
      `${GRAPH_API_BASE}/${campaignId}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(accessToken)}`
    );
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.id) {
      return { success: true, data };
    }
    const metaError = formatMetaError(data, 'fetch_campaign_insights', res.status);
    return { success: false, error: metaError.message, metaError };
  } catch (err: any) {
    const metaError = formatMetaError(err?.message || String(err), 'fetch_campaign_insights');
    return { success: false, error: metaError.message, metaError };
  }
}
