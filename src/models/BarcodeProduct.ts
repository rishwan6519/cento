import mongoose, { Schema, Document } from 'mongoose';

export interface IBarcodeProduct extends Document {
  ownerId: string;
  customerId?: string;
  storeId?: string;
  scope: 'central' | 'store';
  productName: string;
  productCode: string;
  price: number;
  mrp?: number;
  currency: string;
  copies: number;
  barcodeFormat?: 'CODE128' | 'EAN13' | 'EAN8' | 'UPC' | 'CODE39' | 'ITF14' | 'CODABAR';
  customFields: Record<string, string>;
  source: 'manual' | 'csv' | 'excel';
  printCount: number;
  lastPrintedAt?: Date;
  updatedAt: Date;
  createdAt: Date;
}

const BarcodeProductSchema = new Schema<IBarcodeProduct>(
  {
    ownerId: { type: String, required: true, index: true },
    customerId: { type: String, required: false, index: true },
    storeId: { type: String, required: false, index: true },
    scope: { type: String, enum: ['central', 'store'], default: 'store', index: true },
    productName: { type: String, required: true, trim: true },
    productCode: { type: String, required: true, trim: true, index: true },
    price: { type: Number, default: 0 },
    mrp: { type: Number, required: false },
    currency: { type: String, default: '₹' },
    copies: { type: Number, default: 1, min: 1 },
    barcodeFormat: {
      type: String,
      enum: ['CODE128', 'EAN13', 'EAN8', 'UPC', 'CODE39', 'ITF14', 'CODABAR'],
      required: false,
    },
    customFields: { type: Schema.Types.Mixed, default: {} },
    source: { type: String, enum: ['manual', 'csv', 'excel'], default: 'manual' },
    printCount: { type: Number, default: 0 },
    lastPrintedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

BarcodeProductSchema.index({ ownerId: 1, productCode: 1 });
BarcodeProductSchema.index({ ownerId: 1, scope: 1, updatedAt: -1 });

const BarcodeProduct =
  mongoose.models.BarcodeProduct ||
  mongoose.model<IBarcodeProduct>('BarcodeProduct', BarcodeProductSchema);

export default BarcodeProduct;
