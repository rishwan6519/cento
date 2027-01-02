import mongoose, { Schema, Document } from 'mongoose';

export type PostBoostChannel = 'facebook' | 'instagram';
export type PostBoostStatus = 'draft' | 'active' | 'paused' | 'failed' | 'pending_review' | 'dry_run' | 'deleted';

export interface PostBoostDocument extends Document {
  boostId: string;
  storeUserId: mongoose.Types.ObjectId;
  offerId: string;
  offerRef?: mongoose.Types.ObjectId | null;
  offerName?: string;
  socialPostId?: mongoose.Types.ObjectId | null;
  channel: PostBoostChannel;
  metaPostId?: string | null;
  adAccountId?: string;
  campaignName: string;
  objective: string;
  buyingType?: string;
  optimizationGoal?: string;
  billingEvent?: string;
  destinationType?: string;
  budgetType: 'daily' | 'lifetime';
  dailyBudget?: number | null;
  lifetimeBudget?: number | null;
  budgetUnit: 'major' | 'minor';
  currency: string;
  useCampaignBudget?: boolean;
  bidStrategy?: string;
  bidAmount?: number | null;
  startTime?: Date | null;
  endTime?: Date | null;
  durationDays?: number | null;
  status: PostBoostStatus;
  metaStatus: 'ACTIVE' | 'PAUSED';
  specialAdCategories: string[];
  targeting?: Record<string, any>;
  callToAction?: Record<string, any> | null;
  promotedObject?: Record<string, any> | null;
  attributionSpec?: any[] | null;
  trackingSpecs?: any[] | null;
  pacingType?: string[] | null;
  advantageAudience?: boolean;
  dryRun?: boolean;
  metaCampaignId?: string | null;
  metaAdSetId?: string | null;
  metaCreativeId?: string | null;
  metaAdId?: string | null;
  metaRawResponse?: Record<string, any> | null;
  metaError?: Record<string, any> | null;
  failedStep?: string | null;
  errorMessage?: string | null;
  createdBy?: mongoose.Types.ObjectId | null;
  createdByRole?: string | null;
  externalSource?: string | null;
  externalReferenceId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const PostBoostSchema: Schema = new Schema(
  {
    boostId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    storeUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    offerId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    offerRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
      index: true,
    },
    offerName: {
      type: String,
      default: '',
      trim: true,
    },
    socialPostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SocialPost',
      default: null,
      index: true,
    },
    channel: {
      type: String,
      enum: ['facebook', 'instagram'],
      required: true,
      index: true,
    },
    metaPostId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    adAccountId: {
      type: String,
      default: '',
      trim: true,
    },
    campaignName: {
      type: String,
      required: true,
      trim: true,
    },
    objective: {
      type: String,
      default: 'OUTCOME_ENGAGEMENT',
      trim: true,
    },
    buyingType: {
      type: String,
      default: 'AUCTION',
      trim: true,
    },
    optimizationGoal: {
      type: String,
      default: 'POST_ENGAGEMENT',
      trim: true,
    },
    billingEvent: {
      type: String,
      default: 'IMPRESSIONS',
      trim: true,
    },
    destinationType: {
      type: String,
      default: '',
      trim: true,
    },
    budgetType: {
      type: String,
      enum: ['daily', 'lifetime'],
      default: 'daily',
    },
    dailyBudget: {
      type: Number,
      default: null,
    },
    lifetimeBudget: {
      type: Number,
      default: null,
    },
    budgetUnit: {
      type: String,
      enum: ['major', 'minor'],
      default: 'major',
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
    },
    useCampaignBudget: {
      type: Boolean,
      default: false,
    },
    bidStrategy: {
      type: String,
      default: 'LOWEST_COST_WITHOUT_CAP',
      trim: true,
    },
    bidAmount: {
      type: Number,
      default: null,
    },
    startTime: {
      type: Date,
      default: null,
    },
    endTime: {
      type: Date,
      default: null,
    },
    durationDays: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'paused', 'failed', 'pending_review', 'dry_run', 'deleted'],
      default: 'draft',
      index: true,
    },
    metaStatus: {
      type: String,
      enum: ['ACTIVE', 'PAUSED'],
      default: 'PAUSED',
    },
    specialAdCategories: {
      type: [String],
      default: [],
    },
    targeting: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    callToAction: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    promotedObject: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    attributionSpec: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    trackingSpecs: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    pacingType: {
      type: [String],
      default: undefined,
    },
    advantageAudience: {
      type: Boolean,
      default: true,
    },
    dryRun: {
      type: Boolean,
      default: false,
    },
    metaCampaignId: {
      type: String,
      default: null,
      index: true,
    },
    metaAdSetId: {
      type: String,
      default: null,
    },
    metaCreativeId: {
      type: String,
      default: null,
    },
    metaAdId: {
      type: String,
      default: null,
    },
    metaRawResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    metaError: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    failedStep: {
      type: String,
      default: null,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdByRole: {
      type: String,
      default: null,
    },
    externalSource: {
      type: String,
      default: null,
      trim: true,
    },
    externalReferenceId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

PostBoostSchema.index({ offerId: 1, channel: 1, createdAt: -1 });
PostBoostSchema.index({ storeUserId: 1, createdAt: -1 });

if (mongoose.models.PostBoost) {
  delete (mongoose.models as any).PostBoost;
}

export default mongoose.model<PostBoostDocument>('PostBoost', PostBoostSchema);
