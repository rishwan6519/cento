import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/db';
import PostBoost from '@/models/PostBoost';
import {
  fetchMetaCampaignInsights,
  resolveStoreMetaCredentials,
  toMetaBudgetMinorUnits,
  updateMetaBoostEntity,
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

async function findBoost(boostId: string) {
  const trimmed = String(boostId || '').trim();
  if (!trimmed) return null;
  if (mongoose.Types.ObjectId.isValid(trimmed)) {
    const byId = await PostBoost.findById(trimmed);
    if (byId) return byId;
  }
  return await PostBoost.findOne({ boostId: trimmed });
}

// ─── GET /api/social/boost/[boostId] ─────────────────────────────────────────
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ boostId: string }> }
) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const { boostId } = await params;
    const boost = await findBoost(boostId);
    if (!boost) {
      return corsJson({ success: false, message: 'Boost not found' }, { status: 404 });
    }

    const refresh = req.nextUrl.searchParams.get('refresh') === 'true';
    let liveMeta: any = null;
    let metaError: any = null;

    if (refresh && boost.metaCampaignId) {
      const creds = await resolveStoreMetaCredentials(boost.storeUserId);
      if (creds.metaAdsAccessToken) {
        const res = await fetchMetaCampaignInsights(boost.metaCampaignId, creds.metaAdsAccessToken);
        if (res.success) {
          liveMeta = res.data;
        } else {
          metaError = res.metaError;
        }
      }
    }

    return corsJson({
      success: true,
      data: boost,
      liveMeta,
      metaError,
    });
  } catch (error: any) {
    return corsJson(
      { success: false, message: 'Failed to fetch boost', error: error?.message },
      { status: 500 }
    );
  }
}

// ─── PATCH /api/social/boost/[boostId] ───────────────────────────────────────
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ boostId: string }> }
) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const { boostId } = await params;
    const boost = await findBoost(boostId);
    if (!boost) {
      return corsJson({ success: false, message: 'Boost not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const creds = await resolveStoreMetaCredentials(boost.storeUserId, {
      accessToken: body.accessToken,
    });

    const campaignUpdates: Record<string, any> = {};
    const adSetUpdates: Record<string, any> = {};

    if (body.status || body.metaStatus) {
      const targetMetaStatus = String(body.metaStatus || body.status).toUpperCase().trim();
      if (['ACTIVE', 'PAUSED', 'ARCHIVED', 'DELETED'].includes(targetMetaStatus)) {
        campaignUpdates.status = targetMetaStatus;
      }
    }
    if (body.campaignName) {
      campaignUpdates.name = String(body.campaignName).trim();
    }
    if (body.dailyBudget != null && Number(body.dailyBudget) > 0) {
      adSetUpdates.daily_budget = toMetaBudgetMinorUnits(
        Number(body.dailyBudget),
        body.budgetUnit || boost.budgetUnit || 'major',
        boost.currency || 'USD'
      );
    }
    if (body.lifetimeBudget != null && Number(body.lifetimeBudget) > 0) {
      adSetUpdates.lifetime_budget = toMetaBudgetMinorUnits(
        Number(body.lifetimeBudget),
        body.budgetUnit || boost.budgetUnit || 'major',
        boost.currency || 'USD'
      );
    }
    if (body.endTime) {
      const d = new Date(body.endTime);
      if (!isNaN(d.getTime())) adSetUpdates.end_time = d.toISOString();
    }

    const metaErrors: any[] = [];

    if (boost.metaCampaignId && Object.keys(campaignUpdates).length > 0 && creds.metaAdsAccessToken) {
      const res = await updateMetaBoostEntity(
        boost.metaCampaignId,
        creds.metaAdsAccessToken,
        campaignUpdates,
        'update_campaign'
      );
      if (!res.success) metaErrors.push(res.metaError);
    }
    if (boost.metaAdSetId && Object.keys(adSetUpdates).length > 0 && creds.metaAdsAccessToken) {
      const res = await updateMetaBoostEntity(
        boost.metaAdSetId,
        creds.metaAdsAccessToken,
        adSetUpdates,
        'update_adset'
      );
      if (!res.success) metaErrors.push(res.metaError);
    }

    if (metaErrors.length > 0) {
      boost.metaError = metaErrors[0];
      boost.errorMessage = metaErrors[0]?.message || 'Failed to update boost on Meta';
      await boost.save();
      return corsJson(
        {
          success: false,
          message: metaErrors[0]?.message || 'Failed to update boost on Meta',
          metaError: metaErrors[0],
          metaErrors,
          data: boost,
        },
        { status: 502 }
      );
    }

    if (campaignUpdates.status) {
      boost.metaStatus = campaignUpdates.status === 'ACTIVE' ? 'ACTIVE' : 'PAUSED';
      boost.status =
        campaignUpdates.status === 'ACTIVE'
          ? 'active'
          : campaignUpdates.status === 'DELETED'
          ? 'deleted'
          : 'paused';
    }
    if (campaignUpdates.name) boost.campaignName = campaignUpdates.name;
    if (body.dailyBudget != null) boost.dailyBudget = Number(body.dailyBudget);
    if (body.lifetimeBudget != null) boost.lifetimeBudget = Number(body.lifetimeBudget);
    if (body.endTime) boost.endTime = new Date(body.endTime);
    boost.metaError = null;
    boost.errorMessage = null;
    await boost.save();

    return corsJson({
      success: true,
      message: 'Boost updated successfully',
      data: boost,
    });
  } catch (error: any) {
    return corsJson(
      { success: false, message: 'Failed to update boost', error: error?.message },
      { status: 500 }
    );
  }
}

// ─── DELETE /api/social/boost/[boostId] ──────────────────────────────────────
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ boostId: string }> }
) {
  try {
    await connectToDatabase();
    const auth = authenticateBoostRequest(req);
    if (auth.invalidCredential) {
      return corsJson({ success: false, message: auth.error || 'Unauthorized' }, { status: 401 });
    }
    const { boostId } = await params;
    const boost = await findBoost(boostId);
    if (!boost) {
      return corsJson({ success: false, message: 'Boost not found' }, { status: 404 });
    }

    let metaDeleteResult: any = null;
    if (boost.metaCampaignId) {
      const creds = await resolveStoreMetaCredentials(boost.storeUserId);
      if (creds.metaAdsAccessToken) {
        metaDeleteResult = await updateMetaBoostEntity(
          boost.metaCampaignId,
          creds.metaAdsAccessToken,
          { status: 'DELETED' },
          'delete_campaign'
        );
      }
    }

    await PostBoost.findByIdAndDelete(boost._id);

    return corsJson({
      success: true,
      message: 'Boost record removed',
      metaDeleteResult,
    });
  } catch (error: any) {
    return corsJson(
      { success: false, message: 'Failed to delete boost', error: error?.message },
      { status: 500 }
    );
  }
}
