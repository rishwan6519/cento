import mongoose, { Schema, Document } from 'mongoose';

export interface OfferMetaChannelInfo {
  postId?: string | null;
  socialPostId?: mongoose.Types.ObjectId;
  status?: string;
  publishedAt?: Date | null;
  errorMessage?: string | null;
}

export interface OfferDocument extends Document {
  storeUserId: mongoose.Types.ObjectId;
  offerId?: string;
  offerName: string;
  offerDescription: string;
  tagline?: string;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  facebookPostId?: string | null;
  instagramPostId?: string | null;
  metaPosts?: {
    facebook?: OfferMetaChannelInfo;
    instagram?: OfferMetaChannelInfo;
  };
  createdAt: Date;
  updatedAt: Date;
}

const OfferSchema: Schema = new Schema(
  {
    storeUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Store user ID is required'],
    },
    offerId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    offerName: {
      type: String,
      required: [true, 'Offer name is required'],
      trim: true,
    },
    offerDescription: {
      type: String,
      required: [true, 'Offer description is required'],
      trim: true,
    },
    tagline: {
      type: String,
      required: false,
      trim: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    facebookPostId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    instagramPostId: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    metaPosts: {
      facebook: {
        postId: { type: String, default: null },
        socialPostId: { type: mongoose.Schema.Types.ObjectId, ref: 'SocialPost', default: null },
        status: { type: String, default: null },
        publishedAt: { type: Date, default: null },
        errorMessage: { type: String, default: null },
      },
      instagram: {
        postId: { type: String, default: null },
        socialPostId: { type: mongoose.Schema.Types.ObjectId, ref: 'SocialPost', default: null },
        status: { type: String, default: null },
        publishedAt: { type: Date, default: null },
        errorMessage: { type: String, default: null },
      },
    },
  },
  {
    timestamps: true,
  }
);

// Index for duplicate active offer name check per store user
OfferSchema.index({ storeUserId: 1, offerName: 1 });

if (mongoose.models.Offer) {
  delete (mongoose.models as any).Offer;
}
const Offer = mongoose.model<OfferDocument>('Offer', OfferSchema);

export default Offer;
