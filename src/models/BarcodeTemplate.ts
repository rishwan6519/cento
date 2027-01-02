import mongoose, { Schema, Document } from 'mongoose';

export interface ILabelElement {
  id: string;
  type:
    | 'barcode'
    | 'qrcode'
    | 'text'
    | 'field'
    | 'price'
    | 'mrp'
    | 'storeName'
    | 'line'
    | 'rect';
  label: string;
  fieldKey?: string;
  staticText?: string;
  x: number; // mm
  y: number; // mm
  width: number; // mm
  height: number; // mm
  rotation?: number; // deg
  zIndex?: number;
  locked?: boolean;
  // Typography
  fontSize?: number; // pt
  fontFamily?: string;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  fontStyle?: 'normal' | 'italic';
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  backgroundColor?: string;
  prefix?: string;
  suffix?: string;
  strikethrough?: boolean;
  maxLines?: number;
  // Border / Shape
  borderWidth?: number; // mm
  borderColor?: string;
  borderRadius?: number; // mm
  // Barcode / QR specific
  barcodeFormat?: 'CODE128' | 'EAN13' | 'EAN8' | 'UPC' | 'CODE39' | 'ITF14' | 'CODABAR';
  showValue?: boolean;
  barWidth?: number;
  qrErrorLevel?: 'L' | 'M' | 'Q' | 'H';
  qrIncludeText?: boolean;
}

export interface IBarcodeTemplate extends Document {
  ownerId: string;
  customerId?: string;
  storeId?: string;
  scope: 'central' | 'store';
  name: string;
  description?: string;
  labelWidth: number;
  labelHeight: number;
  backgroundColor: string;
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number;
  elements: ILabelElement[];
  isDefault: boolean;
  sharedWithStores: boolean;
  updatedAt: Date;
  createdAt: Date;
}

const LabelElementSchema = new Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['barcode', 'qrcode', 'text', 'field', 'price', 'mrp', 'storeName', 'line', 'rect'],
      required: true,
    },
    label: { type: String, default: 'Element' },
    fieldKey: { type: String },
    staticText: { type: String },
    x: { type: Number, default: 2 },
    y: { type: Number, default: 2 },
    width: { type: Number, default: 40 },
    height: { type: Number, default: 10 },
    rotation: { type: Number, default: 0 },
    zIndex: { type: Number, default: 1 },
    locked: { type: Boolean, default: false },
    fontSize: { type: Number, default: 9 },
    fontFamily: { type: String, default: 'Inter, Arial, sans-serif' },
    fontWeight: { type: String, enum: ['normal', 'medium', 'semibold', 'bold'], default: 'normal' },
    fontStyle: { type: String, enum: ['normal', 'italic'], default: 'normal' },
    textAlign: { type: String, enum: ['left', 'center', 'right'], default: 'left' },
    color: { type: String, default: '#111827' },
    backgroundColor: { type: String, default: 'transparent' },
    prefix: { type: String, default: '' },
    suffix: { type: String, default: '' },
    strikethrough: { type: Boolean, default: false },
    maxLines: { type: Number, default: 1 },
    borderWidth: { type: Number, default: 0.3 },
    borderColor: { type: String, default: '#111827' },
    borderRadius: { type: Number, default: 0 },
    barcodeFormat: {
      type: String,
      enum: ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF14', 'CODABAR'],
      default: 'CODE128',
    },
    showValue: { type: Boolean, default: true },
    barWidth: { type: Number, default: 1.8 },
    qrErrorLevel: { type: String, enum: ['L', 'M', 'Q', 'H'], default: 'M' },
    qrIncludeText: { type: Boolean, default: true },
  },
  { _id: false }
);

const BarcodeTemplateSchema = new Schema<IBarcodeTemplate>(
  {
    ownerId: { type: String, required: true, index: true },
    customerId: { type: String, required: false, index: true },
    storeId: { type: String, required: false, index: true },
    scope: { type: String, enum: ['central', 'store'], default: 'store', index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    labelWidth: { type: Number, default: 62 },
    labelHeight: { type: Number, default: 32 },
    backgroundColor: { type: String, default: '#FFFFFF' },
    borderEnabled: { type: Boolean, default: true },
    borderColor: { type: String, default: '#CBD5E1' },
    borderWidth: { type: Number, default: 0.2 },
    elements: { type: [LabelElementSchema], default: [] },
    isDefault: { type: Boolean, default: false },
    sharedWithStores: { type: Boolean, default: false },
  },
  { timestamps: true }
);

BarcodeTemplateSchema.index({ ownerId: 1, scope: 1 });
BarcodeTemplateSchema.index({ customerId: 1, sharedWithStores: 1 });

const BarcodeTemplate =
  mongoose.models.BarcodeTemplate ||
  mongoose.model<IBarcodeTemplate>('BarcodeTemplate', BarcodeTemplateSchema);

export default BarcodeTemplate;
