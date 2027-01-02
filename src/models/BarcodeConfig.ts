import mongoose, { Schema, Document } from 'mongoose';

export interface IBarcodeMargins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface IBarcodeLayout {
  mode: 'fit' | 'manual';
  fitSubMode: 'by_grid' | 'by_label_size';
  labelWidth: number;
  labelHeight: number;
  columns: number;
  rows: number;
  gapX: number;
  gapY: number;
  offsetX: number;
  offsetY: number;
  showCutGuides: boolean;
  cornerRadius: number;
  centerOnPage: boolean;
}

export interface ICustomColumn {
  key: string;
  label: string;
  type: 'text' | 'number' | 'currency' | 'date';
  defaultValue?: string;
}

export interface ICodeGenRule {
  prefix: string;
  format: 'CODE128' | 'EAN13' | 'EAN8' | 'UPC' | 'CODE39' | 'ITF14' | 'CODABAR';
  mode: 'sequential' | 'random';
  digits: number;
  nextSequence: number;
  suffix: string;
}

export interface IBarcodeConfig extends Document {
  ownerId: string;
  customerId?: string;
  storeId?: string;
  scope: 'central' | 'store';
  setupCompleted: boolean;
  paperPreset: string;
  paperWidth: number;
  paperHeight: number;
  orientation: 'portrait' | 'landscape';
  margins: IBarcodeMargins;
  layout: IBarcodeLayout;
  customColumns: ICustomColumn[];
  currencySymbol: string;
  storeNameLabel: string;
  codeGen: ICodeGenRule;
  activeTemplateId?: string;
  updatedAt: Date;
  createdAt: Date;
}

const BarcodeConfigSchema = new Schema<IBarcodeConfig>(
  {
    ownerId: { type: String, required: true, index: true },
    customerId: { type: String, required: false, index: true },
    storeId: { type: String, required: false, index: true },
    scope: { type: String, enum: ['central', 'store'], default: 'store', index: true },
    setupCompleted: { type: Boolean, default: false },
    paperPreset: { type: String, default: 'A4' },
    paperWidth: { type: Number, default: 210 },
    paperHeight: { type: Number, default: 297 },
    orientation: { type: String, enum: ['portrait', 'landscape'], default: 'portrait' },
    margins: {
      top: { type: Number, default: 10 },
      bottom: { type: Number, default: 10 },
      left: { type: Number, default: 8 },
      right: { type: Number, default: 8 },
    },
    layout: {
      mode: { type: String, enum: ['fit', 'manual'], default: 'fit' },
      fitSubMode: { type: String, enum: ['by_grid', 'by_label_size'], default: 'by_grid' },
      labelWidth: { type: Number, default: 62 },
      labelHeight: { type: Number, default: 32 },
      columns: { type: Number, default: 3 },
      rows: { type: Number, default: 8 },
      gapX: { type: Number, default: 3 },
      gapY: { type: Number, default: 3 },
      offsetX: { type: Number, default: 0 },
      offsetY: { type: Number, default: 0 },
      showCutGuides: { type: Boolean, default: true },
      cornerRadius: { type: Number, default: 1.5 },
      centerOnPage: { type: Boolean, default: true },
    },
    customColumns: [
      {
        key: { type: String, required: true },
        label: { type: String, required: true },
        type: { type: String, enum: ['text', 'number', 'currency', 'date'], default: 'text' },
        defaultValue: { type: String, default: '' },
      },
    ],
    currencySymbol: { type: String, default: '₹' },
    storeNameLabel: { type: String, default: 'My Store' },
    codeGen: {
      prefix: { type: String, default: 'PRD' },
      format: {
        type: String,
        enum: ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF14', 'CODABAR'],
        default: 'CODE128',
      },
      mode: { type: String, enum: ['sequential', 'random'], default: 'sequential' },
      digits: { type: Number, default: 6 },
      nextSequence: { type: Number, default: 1001 },
      suffix: { type: String, default: '' },
    },
    activeTemplateId: { type: String, required: false },
  },
  { timestamps: true }
);

BarcodeConfigSchema.index({ ownerId: 1, scope: 1, storeId: 1 }, { unique: true });

const BarcodeConfig =
  mongoose.models.BarcodeConfig ||
  mongoose.model<IBarcodeConfig>('BarcodeConfig', BarcodeConfigSchema);

export default BarcodeConfig;
