// import mongoose, { Schema, Document } from 'mongoose';

// export enum UserRole {
//   User = 'user',
//   SuperUser = 'superUser',
//   Admin = 'admin',
//   Developer = 'developer',
// }

// export interface UserDocument extends Document {
//   controllerId?: mongoose.Types.ObjectId;
//   username: string;
//   password: string;
//   role: UserRole;
//   blockCoding?: boolean;
//   peopleDetection?: boolean;
//   platform?: boolean;
// }

// const UserSchema: Schema = new Schema({
//   controllerId: {
//     type: mongoose.Schema.Types.ObjectId,
//     required: false
//   },
//   username: { 
//     type: String, 
//     required: [true, 'Username is required'],
//     unique: true, 
//     trim: true
//   },
//   password: { 
//     type: String, 
//     required: [true, 'Password is required']
//   },
//   blockCoding: { 
//     type: Boolean, 
//     default: false 
//   },
//   peopleDetection: { 
//     type: Boolean, 
//     default: false 
//   },
//   platform: { 
//     type: Boolean, 
//     default: false 
//   },
//   role: { 
//     type: String, 
//     enum: Object.values(UserRole), 
//     default: UserRole.User
//   }
// }, { 
//   timestamps: true 
// });



// const User = mongoose.models.User || mongoose.model<UserDocument>('User', UserSchema);

// export default User;



import mongoose, { Schema, Document } from 'mongoose';

export enum UserRole {
  User = 'user',
  SuperUser = 'superUser',
  Reseller = 'reseller',
  Admin = 'admin',
  Developer = 'developer',
  AccountAdmin = 'account_admin',
  AccountMarketing = 'account_marketing',
  Store = 'store',
  DemoStore = 'demo_store',
}

export interface UserDocument extends Document {
  controllerId?: mongoose.Types.ObjectId;
  username: string;
  password: string;
  role: UserRole;
  blockCoding?: boolean;
  peopleDetection?: boolean;
  platform?: boolean;
  storeName?: string;
  storeLocation?: string;
  customerId?: mongoose.Types.ObjectId;
  operatorName?: string;
  phone?: string;
  email?: string;
  companyName?: string;
  location?: string;
  hasAllStoreAccess?: boolean;
  assignedStoreId?: mongoose.Types.ObjectId;
  mediaProvisioning?: boolean;
  provisionedFiles?: { name: string; url: string }[];
  fcmTokens?: string[];
  notificationFrequency?: number;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  accountStatus?: 'active' | 'paused' | 'deleted';
  createdBy?: mongoose.Types.ObjectId;
  activeAlerts?: any[];
  photo?: string;
  employeeId?: string;
  idProofAttach?: string;
  permissions?: string[];
  defaultAnnouncementFrequency?: number;
  announcementPlaybackMode?: 'foreground' | 'background';
  announcementAfterSongsCount?: number;
  announcementInBetweenCount?: number;
  socialCredentials?: {
    facebookPageId?: string;
    facebookPageAccessToken?: string;
    facebookPageName?: string;
    instagramBusinessId?: string;
    instagramUsername?: string;
    adAccountId?: string;
    metaAdsAccessToken?: string;
    metaCurrency?: string;
  };
}

const UserSchema: Schema = new Schema({
  controllerId: {
    type: mongoose.Schema.Types.ObjectId,
    required: false
  },
  username: { 
    type: String, 
    required: [true, 'Username is required'],
    unique: true, 
    trim: true
  },
  password: { 
    type: String, 
    required: [true, 'Password is required']
  },
  blockCoding: { 
    type: Boolean, 
    default: false 
  },
  peopleDetection: { 
    type: Boolean, 
    default: false 
  },
  platform: { 
    type: Boolean, 
    default: false 
  },
  storeName: {               // Added storeName field
    type: String,
    required: false
  },
  storeLocation: {
    type: String,
    required: false
  },
  operatorName: { type: String, required: false },
  phone: { type: String, required: false },
  email: { type: String, required: false },
  companyName: { type: String, required: false },
  location: { type: String, required: false },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: false
  },
  role: { 
    type: String, 
    enum: Object.values(UserRole), 
    default: UserRole.User
  },
  approvalStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'approved'
  },
  accountStatus: {
    type: String,
    enum: ['active', 'paused', 'deleted'],
    default: 'active'
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  hasAllStoreAccess: {
    type: Boolean,
    default: false
  },
  assignedStoreId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false
  },
  mediaProvisioning: {
    type: Boolean,
    default: false
  },
  provisionedFiles: {
    type: [{ name: String, url: String }],
    default: []
  },
  fcmTokens: {
    type: [String],
    default: []
  },
  notificationFrequency: {
    type: Number,
    required: false,
    default: 60
  },
  activeAlerts: {
    type: [mongoose.Schema.Types.Mixed],
    default: []
  },
  photo: { type: String, required: false },
  employeeId: { type: String, required: false },
  idProofAttach: { type: String, required: false },
  permissions: { type: [String], default: [] },
  defaultAnnouncementFrequency: { type: Number, default: 1 },
  announcementPlaybackMode: {
    type: String,
    enum: ['foreground', 'background'],
    default: 'foreground',
  },
  announcementAfterSongsCount: {
    type: Number,
    min: 1,
    default: 1,
  },
  announcementInBetweenCount: {
    type: Number,
    min: 1,
    default: 1,
  },
  socialCredentials: {
    facebookPageId: { type: String, required: false },
    facebookPageAccessToken: { type: String, required: false },
    facebookPageName: { type: String, required: false },
    instagramBusinessId: { type: String, required: false },
    instagramUsername: { type: String, required: false },
    adAccountId: { type: String, required: false },
    metaAdsAccessToken: { type: String, required: false },
    metaCurrency: { type: String, required: false },
  }
}, { 
  timestamps: true 
});

// Delete cached model to force re-registration with updated schema (needed for enum changes in dev)
if (mongoose.models.User) {
  delete (mongoose.models as any).User;
}
const User = mongoose.model<UserDocument>('User', UserSchema);

export default User;