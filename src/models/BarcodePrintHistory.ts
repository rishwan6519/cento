import mongoose, { Schema, Document } from 'mongoose';

export interface IBarcodePrintHistory extends Document {
  ownerId: string;
  customerId?: string;
  storeId?: string;
  storeName?: string;
  scope: 'central' | 'store';
  jobName: string;
  actionType: 'print' | 'pdf' | 'saved';
  printedByName?: string;
  paperPreset: string;
  paperWidth: number;
  paperHeight: number;
  orientation: 'portrait' | 'landscape';
  margins: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  layoutSnapshot: {
    mode: 'fit' | 'manual';
    labelWidth: number;
    labelHeight: number;
    columns: number;
    rows: number;
    gapX: number;
    gapY: number;
  };
  templateName: string;
  templateSnapshot?: any;
  startSlot: number;
  totalLabels: number;
  totalPages: number;
  products: Array<{
    productId?: string;
    productName: string;
    productCode: string;
    price: number;
    mrp?: number;
    currency: string;
    copies: number;
    barcodeFormat?: string;
    customFields?: Record<string, string>;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const HistoryProductSnapshotSchema = new Schema(
  {
    productId: { type: String, required: false },
    productName: { type: String, required: true },
    productCode: { type: String, required: true },
    price: { type: Number, default: 0 },
    mrp: { type: Number, required: false },
    currency: { type: String, default: '₹' },
    copies: { type: Number, default: 1 },
    barcodeFormat: { type: String, required: false },
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const BarcodePrintHistorySchema = new Schema<IBarcodePrintHistory>(
  {
    ownerId: { type: String, required: true, index: true },
    customerId: { type: String, required: false, index: true },
    storeId: { type: String, required: false, index: true },
    storeName: { type: String, default: '' },
    scope: { type: String, enum: ['central', 'store'], default: 'store', index: true },
    jobName: { type: String, required: true, trim: true },
    actionType: { type: String, enum: ['print', 'pdf', 'saved'], default: 'print' },
    printedByName: { type: String, default: '' },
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
    layoutSnapshot: {
      mode: { type: String, enum: ['fit', 'manual'], default: 'fit' },
      labelWidth: { type: Number, default: 62 },
      labelHeight: { type: Number, default: 32 },
      columns: { type: Number, default: 3 },
      rows: { type: Number, default: 8 },
      gapX: { type: Number, default: 3 },
      gapY: { type: Number, default: 3 },
    },
    templateName: { type: String, default: 'Default Label' },
    templateSnapshot: { type: Schema.Types.Mixed },
    startSlot: { type: Number, default: 1 },
    totalLabels: { type: Number, default: 0 },
    totalPages: { type: Number, default: 1 },
    products: { type: [HistoryProductSnapshotSchema], default: [] },
  },
  { timestamps: true }
);

BarcodePrintHistorySchema.index({ ownerId: 1, scope: 1, createdAt: -1 });

const BarcodePrintHistory =
  mongoose.models.BarcodePrintHistory ||
  mongoose.model<IBarcodePrintHistory>('BarcodePrintHistory', BarcodePrintHistorySchema);

export default BarcodePrintHistory;
