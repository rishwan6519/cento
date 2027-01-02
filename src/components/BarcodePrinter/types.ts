export type BarcodeFormat =
  | 'CODE128'
  | 'EAN13'
  | 'EAN8'
  | 'UPC'
  | 'CODE39'
  | 'ITF14'
  | 'CODABAR';

export interface PaperPreset {
  id: string;
  label: string;
  width: number; // mm (portrait base)
  height: number; // mm (portrait base)
  category: 'sheet' | 'thermal' | 'custom';
  description: string;
}

export const PAPER_PRESETS: PaperPreset[] = [
  { id: 'A3', label: 'A3', width: 297, height: 420, category: 'sheet', description: '297 × 420 mm' },
  { id: 'A4', label: 'A4', width: 210, height: 297, category: 'sheet', description: '210 × 297 mm' },
  { id: 'A5', label: 'A5', width: 148, height: 210, category: 'sheet', description: '148 × 210 mm' },
  { id: 'B5', label: 'B5', width: 176, height: 250, category: 'sheet', description: '176 × 250 mm' },
  { id: 'Letter', label: 'Letter', width: 215.9, height: 279.4, category: 'sheet', description: '215.9 × 279.4 mm' },
  { id: 'Legal', label: 'Legal', width: 215.9, height: 355.6, category: 'sheet', description: '215.9 × 355.6 mm' },
  { id: 'Thermal_50x25', label: 'Thermal 50×25', width: 50, height: 25, category: 'thermal', description: '50 × 25 mm single roll' },
  { id: 'Thermal_50x30', label: 'Thermal 50×30', width: 50, height: 30, category: 'thermal', description: '50 × 30 mm single roll' },
  { id: 'Thermal_58x40', label: 'Thermal 58×40', width: 58, height: 40, category: 'thermal', description: '58 × 40 mm roll' },
  { id: 'Thermal_80x50', label: 'Thermal 80×50', width: 80, height: 50, category: 'thermal', description: '80 × 50 mm roll' },
  { id: 'Thermal_100x150', label: 'Shipping 100×150', width: 100, height: 150, category: 'thermal', description: '100 × 150 mm label' },
  { id: 'Custom', label: 'Custom (mm)', width: 210, height: 297, category: 'custom', description: 'Enter custom width & height' },
];

export const BARCODE_FORMATS: Array<{ value: BarcodeFormat; label: string; hint: string }> = [
  { value: 'CODE128', label: 'CODE 128', hint: 'Best for SKUs & alphanumeric' },
  { value: 'EAN13', label: 'EAN-13', hint: '12–13 digits (retail standard)' },
  { value: 'EAN8', label: 'EAN-8', hint: '7–8 digits (small items)' },
  { value: 'UPC', label: 'UPC-A', hint: '11–12 digits (US retail)' },
  { value: 'CODE39', label: 'CODE 39', hint: 'Uppercase, digits & symbols' },
  { value: 'ITF14', label: 'ITF-14', hint: '13–14 digits (cartons)' },
  { value: 'CODABAR', label: 'Codabar', hint: 'Numeric retail/inventory' },
];

export const CURRENCY_OPTIONS = ['₹', '$', '€', '£', 'AED', 'AUD', 'SGD', 'SAR', 'JPY'];

export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface LayoutSettings {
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

export interface CustomColumn {
  key: string;
  label: string;
  type: 'text' | 'number' | 'currency' | 'date';
  defaultValue?: string;
}

export interface CodeGenRule {
  prefix: string;
  format: BarcodeFormat;
  mode: 'sequential' | 'random';
  digits: number;
  nextSequence: number;
  suffix: string;
}

export interface BarcodeConfigData {
  _id?: string;
  ownerId: string;
  customerId?: string;
  storeId?: string;
  scope: 'central' | 'store';
  setupCompleted: boolean;
  paperPreset: string;
  paperWidth: number;
  paperHeight: number;
  orientation: 'portrait' | 'landscape';
  margins: Margins;
  layout: LayoutSettings;
  customColumns: CustomColumn[];
  currencySymbol: string;
  storeNameLabel: string;
  codeGen: CodeGenRule;
  activeTemplateId?: string;
}

export type LabelElementType =
  | 'barcode'
  | 'qrcode'
  | 'text'
  | 'field'
  | 'price'
  | 'mrp'
  | 'storeName'
  | 'line'
  | 'rect';

export interface LabelElement {
  id: string;
  type: LabelElementType;
  label: string;
  fieldKey?: string;
  staticText?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  zIndex?: number;
  locked?: boolean;
  fontSize?: number;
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
  borderWidth?: number;
  borderColor?: string;
  borderRadius?: number;
  barcodeFormat?: BarcodeFormat;
  showValue?: boolean;
  barWidth?: number;
  qrErrorLevel?: 'L' | 'M' | 'Q' | 'H';
  qrIncludeText?: boolean;
}

export interface BarcodeTemplateData {
  _id?: string;
  ownerId?: string;
  customerId?: string;
  storeId?: string;
  scope?: 'central' | 'store';
  name: string;
  description?: string;
  labelWidth: number;
  labelHeight: number;
  backgroundColor: string;
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number;
  elements: LabelElement[];
  isDefault: boolean;
  sharedWithStores: boolean;
  updatedAt?: string;
}

export interface BarcodeProductData {
  _id?: string;
  localId?: string;
  productName: string;
  productCode: string;
  price: number;
  mrp?: number;
  currency: string;
  copies: number;
  barcodeFormat?: BarcodeFormat;
  customFields: Record<string, string>;
  source: 'manual' | 'csv' | 'excel';
  printCount?: number;
  lastPrintedAt?: string;
  updatedAt?: string;
  selected?: boolean;
}

export interface BarcodePrintHistoryData {
  _id: string;
  jobName: string;
  actionType: 'print' | 'pdf' | 'saved';
  printedByName?: string;
  storeName?: string;
  paperPreset: string;
  paperWidth: number;
  paperHeight: number;
  orientation: 'portrait' | 'landscape';
  margins: Margins;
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
  templateSnapshot?: BarcodeTemplateData;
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
    barcodeFormat?: BarcodeFormat;
    customFields?: Record<string, string>;
  }>;
  createdAt: string;
}

export interface ComputedLayout {
  pageWidth: number;
  pageHeight: number;
  printableWidth: number;
  printableHeight: number;
  columns: number;
  rows: number;
  labelWidth: number;
  labelHeight: number;
  gapX: number;
  gapY: number;
  startX: number;
  startY: number;
  labelsPerPage: number;
  overflowX: boolean;
  overflowY: boolean;
}

export const SAMPLE_PRODUCT: BarcodeProductData = {
  localId: 'sample',
  productName: 'Classic Cotton Shirt',
  productCode: 'PRD001001',
  price: 1299,
  mrp: 1599,
  currency: '₹',
  copies: 1,
  barcodeFormat: 'CODE128',
  customFields: {
    brand: 'Urban Loom',
    category: 'Apparel',
    size: 'L',
    color: 'Navy',
    batch: 'B26-04',
  },
  source: 'manual',
};

export function createDefaultTemplate(
  labelWidth = 62,
  labelHeight = 32,
  storeName = 'My Store'
): BarcodeTemplateData {
  const pad = Math.min(2.5, labelWidth * 0.04);
  const innerW = Math.max(10, labelWidth - pad * 2);
  const storeH = Math.max(3.5, labelHeight * 0.13);
  const nameH = Math.max(4.5, labelHeight * 0.16);
  const priceH = Math.max(5, labelHeight * 0.18);
  const bcH = Math.max(10, labelHeight - pad * 2 - storeH - nameH - priceH - 1.5);

  return {
    name: 'Standard Retail Label',
    description: 'Clean shop barcode with store header, product name, price & CODE128 barcode',
    labelWidth,
    labelHeight,
    backgroundColor: '#FFFFFF',
    borderEnabled: true,
    borderColor: '#CBD5E1',
    borderWidth: 0.25,
    isDefault: true,
    sharedWithStores: false,
    elements: [
      {
        id: 'el_store',
        type: 'storeName',
        label: 'Store Name',
        fieldKey: 'storeName',
        staticText: storeName,
        x: pad,
        y: pad,
        width: innerW,
        height: storeH,
        fontSize: Math.max(5.5, Math.min(8, labelHeight * 0.22)),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: 'bold',
        textAlign: 'center',
        color: '#0F172A',
        zIndex: 1,
      },
      {
        id: 'el_name',
        type: 'field',
        label: 'Product Name',
        fieldKey: 'productName',
        x: pad,
        y: pad + storeH + 0.3,
        width: innerW,
        height: nameH,
        fontSize: Math.max(6.5, Math.min(9.5, labelHeight * 0.26)),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: 'semibold',
        textAlign: 'center',
        color: '#1E293B',
        maxLines: 1,
        zIndex: 2,
      },
      {
        id: 'el_barcode',
        type: 'barcode',
        label: 'Barcode',
        fieldKey: 'productCode',
        x: pad + 1,
        y: pad + storeH + nameH + 0.8,
        width: Math.max(8, innerW - 2),
        height: bcH,
        barcodeFormat: 'CODE128',
        showValue: true,
        barWidth: 1.6,
        fontSize: Math.max(6, Math.min(8.5, labelHeight * 0.22)),
        color: '#000000',
        backgroundColor: '#FFFFFF',
        zIndex: 3,
      },
      {
        id: 'el_price',
        type: 'price',
        label: 'Price',
        fieldKey: 'price',
        prefix: 'Price: ',
        x: pad,
        y: labelHeight - pad - priceH + 0.2,
        width: innerW,
        height: priceH,
        fontSize: Math.max(7.5, Math.min(11, labelHeight * 0.3)),
        fontFamily: 'Inter, Arial, sans-serif',
        fontWeight: 'bold',
        textAlign: 'center',
        color: '#0F172A',
        zIndex: 4,
      },
    ],
  };
}

export function createQrTemplate(
  labelWidth = 62,
  labelHeight = 32,
  storeName = 'My Store'
): BarcodeTemplateData {
  const pad = Math.min(2.5, labelWidth * 0.04);
  const qrSize = Math.max(12, Math.min(labelHeight - pad * 2, labelWidth * 0.38));
  const textX = pad + qrSize + 2.5;
  const textW = Math.max(12, labelWidth - textX - pad);

  return {
    name: 'QR Smart Product Label',
    description: 'Scannable QR code on the left with product name, SKU, and price',
    labelWidth,
    labelHeight,
    backgroundColor: '#FFFFFF',
    borderEnabled: true,
    borderColor: '#CBD5E1',
    borderWidth: 0.25,
    isDefault: false,
    sharedWithStores: false,
    elements: [
      {
        id: 'el_qr',
        type: 'qrcode',
        label: 'QR Code',
        fieldKey: 'productCode',
        x: pad,
        y: (labelHeight - qrSize) / 2,
        width: qrSize,
        height: qrSize,
        qrErrorLevel: 'M',
        qrIncludeText: false,
        color: '#000000',
        backgroundColor: '#FFFFFF',
        zIndex: 1,
      },
      {
        id: 'el_store_qr',
        type: 'storeName',
        label: 'Store Name',
        fieldKey: 'storeName',
        staticText: storeName,
        x: textX,
        y: pad,
        width: textW,
        height: 4,
        fontSize: 6.5,
        fontWeight: 'bold',
        textAlign: 'left',
        color: '#0E7490',
        zIndex: 2,
      },
      {
        id: 'el_name_qr',
        type: 'field',
        label: 'Product Name',
        fieldKey: 'productName',
        x: textX,
        y: pad + 4.5,
        width: textW,
        height: 8.5,
        fontSize: 8.5,
        fontWeight: 'bold',
        textAlign: 'left',
        color: '#0F172A',
        maxLines: 2,
        zIndex: 3,
      },
      {
        id: 'el_code_qr',
        type: 'field',
        label: 'Product Code',
        fieldKey: 'productCode',
        prefix: 'SKU: ',
        x: textX,
        y: pad + 13.5,
        width: textW,
        height: 4.5,
        fontSize: 6.5,
        fontWeight: 'medium',
        textAlign: 'left',
        color: '#475569',
        zIndex: 4,
      },
      {
        id: 'el_price_qr',
        type: 'price',
        label: 'Price',
        fieldKey: 'price',
        prefix: '',
        x: textX,
        y: labelHeight - pad - 7,
        width: textW,
        height: 6.5,
        fontSize: 11,
        fontWeight: 'bold',
        textAlign: 'left',
        color: '#0F172A',
        zIndex: 5,
      },
    ],
  };
}

export function createCompactPriceTagTemplate(
  labelWidth = 62,
  labelHeight = 32,
  storeName = 'My Store'
): BarcodeTemplateData {
  const pad = 2;
  const innerW = labelWidth - pad * 2;
  return {
    name: 'MRP & Discount Price Tag',
    description: 'Highlights store name, product, MRP strikethrough, sale price & barcode',
    labelWidth,
    labelHeight,
    backgroundColor: '#FFFFFF',
    borderEnabled: true,
    borderColor: '#0F172A',
    borderWidth: 0.35,
    isDefault: false,
    sharedWithStores: false,
    elements: [
      {
        id: 'el_header_bar',
        type: 'rect',
        label: 'Header Strip',
        x: 0,
        y: 0,
        width: labelWidth,
        height: 6,
        backgroundColor: '#0B2830',
        borderWidth: 0,
        borderColor: 'transparent',
        zIndex: 1,
      },
      {
        id: 'el_store_t',
        type: 'storeName',
        label: 'Store Name',
        fieldKey: 'storeName',
        staticText: storeName,
        x: pad,
        y: 0.8,
        width: innerW,
        height: 4.4,
        fontSize: 6.8,
        fontWeight: 'bold',
        textAlign: 'center',
        color: '#FFFFFF',
        zIndex: 2,
      },
      {
        id: 'el_name_t',
        type: 'field',
        label: 'Product Name',
        fieldKey: 'productName',
        x: pad,
        y: 6.8,
        width: innerW,
        height: 4.5,
        fontSize: 7.5,
        fontWeight: 'semibold',
        textAlign: 'center',
        color: '#0F172A',
        zIndex: 3,
      },
      {
        id: 'el_mrp_t',
        type: 'mrp',
        label: 'MRP',
        fieldKey: 'mrp',
        prefix: 'MRP ',
        strikethrough: true,
        x: pad,
        y: 11.4,
        width: innerW * 0.45,
        height: 4.5,
        fontSize: 7,
        fontWeight: 'normal',
        textAlign: 'right',
        color: '#64748B',
        zIndex: 4,
      },
      {
        id: 'el_price_t',
        type: 'price',
        label: 'Sale Price',
        fieldKey: 'price',
        prefix: 'NOW ',
        x: pad + innerW * 0.48,
        y: 11,
        width: innerW * 0.52,
        height: 5.2,
        fontSize: 9.5,
        fontWeight: 'bold',
        textAlign: 'left',
        color: '#EA580C',
        zIndex: 5,
      },
      {
        id: 'el_line_t',
        type: 'line',
        label: 'Divider',
        x: pad,
        y: 16.5,
        width: innerW,
        height: 0.3,
        backgroundColor: '#CBD5E1',
        zIndex: 6,
      },
      {
        id: 'el_bc_t',
        type: 'barcode',
        label: 'Barcode',
        fieldKey: 'productCode',
        x: pad + 1,
        y: 17.2,
        width: innerW - 2,
        height: Math.max(10, labelHeight - 18.8),
        barcodeFormat: 'CODE128',
        showValue: true,
        barWidth: 1.5,
        fontSize: 6.5,
        color: '#000000',
        backgroundColor: '#FFFFFF',
        zIndex: 7,
      },
    ],
  };
}
