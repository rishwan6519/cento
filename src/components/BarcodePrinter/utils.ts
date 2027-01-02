import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { PDFDocument, rgb } from 'pdf-lib';
import {
  BarcodeConfigData,
  BarcodeFormat,
  BarcodeProductData,
  BarcodeTemplateData,
  CodeGenRule,
  ComputedLayout,
  CustomColumn,
  LabelElement,
} from './types';

export const MM_TO_PX_96 = 96 / 25.4; // ~3.7795
export const MM_TO_PT = 72 / 25.4; // ~2.8346

/** Round to 2 decimals cleanly */
export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/** Get effective page width & height taking orientation into account */
export function getEffectivePageSize(
  paperWidth: number,
  paperHeight: number,
  orientation: 'portrait' | 'landscape'
): { width: number; height: number } {
  const minDim = Math.min(paperWidth, paperHeight);
  const maxDim = Math.max(paperWidth, paperHeight);
  if (orientation === 'landscape') {
    return { width: round2(maxDim), height: round2(minDim) };
  }
  return { width: round2(minDim), height: round2(maxDim) };
}

/** Compute exact printable area, columns, rows, label size, and start offsets in mm */
export function calculateLayout(config: BarcodeConfigData): ComputedLayout {
  const { width: pageWidth, height: pageHeight } = getEffectivePageSize(
    Number(config.paperWidth) || 210,
    Number(config.paperHeight) || 297,
    config.orientation
  );

  const mTop = Math.max(0, Number(config.margins?.top) || 0);
  const mBottom = Math.max(0, Number(config.margins?.bottom) || 0);
  const mLeft = Math.max(0, Number(config.margins?.left) || 0);
  const mRight = Math.max(0, Number(config.margins?.right) || 0);

  const printableWidth = Math.max(5, round2(pageWidth - mLeft - mRight));
  const printableHeight = Math.max(5, round2(pageHeight - mTop - mBottom));

  const layout = config.layout;
  const gapX = Math.max(0, Number(layout.gapX) || 0);
  const gapY = Math.max(0, Number(layout.gapY) || 0);
  const offsetX = Number(layout.offsetX) || 0;
  const offsetY = Number(layout.offsetY) || 0;

  let columns = Math.max(1, Math.floor(Number(layout.columns) || 1));
  let rows = Math.max(1, Math.floor(Number(layout.rows) || 1));
  let labelWidth = Math.max(5, Number(layout.labelWidth) || 50);
  let labelHeight = Math.max(5, Number(layout.labelHeight) || 25);

  if (layout.mode === 'fit') {
    if (layout.fitSubMode === 'by_label_size') {
      // Maximize how many labels of chosen size fit inside printable area
      columns = Math.max(1, Math.floor((printableWidth + gapX) / (labelWidth + gapX)));
      rows = Math.max(1, Math.floor((printableHeight + gapY) / (labelHeight + gapY)));
    } else {
      // Fit chosen columns x rows cleanly to fill printable area
      labelWidth = Math.max(
        5,
        round2((printableWidth - gapX * (columns - 1)) / columns)
      );
      labelHeight = Math.max(
        5,
        round2((printableHeight - gapY * (rows - 1)) / rows)
      );
    }
  }

  const totalGridW = columns * labelWidth + Math.max(0, columns - 1) * gapX;
  const totalGridH = rows * labelHeight + Math.max(0, rows - 1) * gapY;

  const extraX = printableWidth - totalGridW;
  const extraY = printableHeight - totalGridH;

  const startX = round2(
    mLeft + (layout.centerOnPage && extraX > 0 ? extraX / 2 : 0) + offsetX
  );
  const startY = round2(
    mTop + (layout.centerOnPage && extraY > 0 ? extraY / 2 : 0) + offsetY
  );

  return {
    pageWidth,
    pageHeight,
    printableWidth,
    printableHeight,
    columns,
    rows,
    labelWidth: round2(labelWidth),
    labelHeight: round2(labelHeight),
    gapX: round2(gapX),
    gapY: round2(gapY),
    startX,
    startY,
    labelsPerPage: columns * rows,
    overflowX: totalGridW > printableWidth + 0.1,
    overflowY: totalGridH > printableHeight + 0.1,
  };
}

/** Calculate GS1 check digit for EAN-13, EAN-8, UPC-A, ITF-14 */
export function computeGs1CheckDigit(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  let sum = 0;
  for (let i = clean.length - 1, pos = 0; i >= 0; i--, pos++) {
    const n = Number(clean[i]);
    sum += pos % 2 === 0 ? n * 3 : n;
  }
  const mod = sum % 10;
  return String(mod === 0 ? 0 : 10 - mod);
}

/** Generate a single valid barcode/product code based on generator rule */
export function generateBarcodeCode(
  rule: CodeGenRule,
  sequenceOverride?: number
): { code: string; nextSequence: number } {
  const seq = sequenceOverride ?? rule.nextSequence ?? 1001;
  const digits = Math.max(4, Math.min(13, Number(rule.digits) || 6));

  const randomDigits = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += Math.floor(Math.random() * 10);
    }
    return out;
  };

  if (rule.format === 'EAN13') {
    const base =
      rule.mode === 'random'
        ? `890${randomDigits(9)}`
        : `890${String(seq).padStart(9, '0').slice(-9)}`;
    return { code: base + computeGs1CheckDigit(base), nextSequence: seq + 1 };
  }
  if (rule.format === 'EAN8') {
    const base =
      rule.mode === 'random'
        ? `2${randomDigits(6)}`
        : `2${String(seq).padStart(6, '0').slice(-6)}`;
    return { code: base + computeGs1CheckDigit(base), nextSequence: seq + 1 };
  }
  if (rule.format === 'UPC') {
    const base =
      rule.mode === 'random'
        ? `0${randomDigits(10)}`
        : `0${String(seq).padStart(10, '0').slice(-10)}`;
    return { code: base + computeGs1CheckDigit(base), nextSequence: seq + 1 };
  }
  if (rule.format === 'ITF14') {
    const base =
      rule.mode === 'random'
        ? `100${randomDigits(10)}`
        : `100${String(seq).padStart(10, '0').slice(-10)}`;
    return { code: base + computeGs1CheckDigit(base), nextSequence: seq + 1 };
  }
  if (rule.format === 'CODABAR') {
    const body =
      rule.mode === 'random'
        ? randomDigits(digits)
        : String(seq).padStart(digits, '0');
    return { code: body, nextSequence: seq + 1 };
  }

  const prefix = (rule.prefix || '').toUpperCase().replace(/[^A-Z0-9-_]/g, '');
  const suffix = (rule.suffix || '').toUpperCase().replace(/[^A-Z0-9-_]/g, '');
  const core =
    rule.mode === 'random'
      ? randomDigits(digits)
      : String(seq).padStart(digits, '0');
  return { code: `${prefix}${core}${suffix}`, nextSequence: seq + 1 };
}

/** Normalize barcode value to prevent JsBarcode crashes */
export function sanitizeBarcodeValue(value: string, format: BarcodeFormat): string {
  const raw = String(value || '').trim() || '1234567890';
  if (format === 'EAN13') {
    const d = raw.replace(/\D/g, '');
    if (d.length === 13) return d;
    const base = d.padEnd(12, '0').slice(0, 12);
    return base + computeGs1CheckDigit(base);
  }
  if (format === 'EAN8') {
    const d = raw.replace(/\D/g, '');
    if (d.length === 8) return d;
    const base = d.padEnd(7, '0').slice(0, 7);
    return base + computeGs1CheckDigit(base);
  }
  if (format === 'UPC') {
    const d = raw.replace(/\D/g, '');
    if (d.length === 12) return d;
    const base = d.padEnd(11, '0').slice(0, 11);
    return base + computeGs1CheckDigit(base);
  }
  if (format === 'ITF14') {
    const d = raw.replace(/\D/g, '');
    if (d.length === 14) return d;
    const base = d.padEnd(13, '0').slice(0, 13);
    return base + computeGs1CheckDigit(base);
  }
  if (format === 'CODABAR') {
    return raw.replace(/[^0-9\-$:/.+]/g, '') || '123456';
  }
  if (format === 'CODE39') {
    return raw.toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '') || 'CODE39';
  }
  return raw;
}

/** Render barcode to inline SVG markup string */
export function renderBarcodeSvgString(
  value: string,
  options: {
    format?: BarcodeFormat;
    showValue?: boolean;
    lineColor?: string;
    background?: string;
    barWidth?: number;
    fontSize?: number;
  } = {}
): string {
  if (typeof document === 'undefined') return '';
  const format = options.format || 'CODE128';
  const safeVal = sanitizeBarcodeValue(value, format);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svg, safeVal, {
      format,
      displayValue: options.showValue !== false,
      lineColor: options.lineColor || '#000000',
      background: options.background || 'transparent',
      width: Math.max(1, Math.min(4, Number(options.barWidth) || 1.8)),
      height: 56,
      margin: 2,
      fontSize: Math.max(8, Math.min(20, Math.round((Number(options.fontSize) || 8) * 1.45))),
      font: 'monospace',
      textMargin: 2,
    });
  } catch {
    // Fallback to CODE128 if invalid for requested format
    try {
      JsBarcode(svg, String(value || '000000'), {
        format: 'CODE128',
        displayValue: options.showValue !== false,
        lineColor: options.lineColor || '#000000',
        background: options.background || 'transparent',
        width: 1.6,
        height: 56,
        margin: 2,
        fontSize: 12,
      });
    } catch {
      return '';
    }
  }
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  return svg.outerHTML;
}

/** Render barcode to crisp PNG DataURL (used for PDF export) */
export function renderBarcodePngDataUrl(
  value: string,
  options: {
    format?: BarcodeFormat;
    showValue?: boolean;
    lineColor?: string;
    background?: string;
    barWidth?: number;
    fontSize?: number;
  } = {}
): string {
  if (typeof document === 'undefined') return '';
  const format = options.format || 'CODE128';
  const safeVal = sanitizeBarcodeValue(value, format);
  const canvas = document.createElement('canvas');
  try {
    JsBarcode(canvas, safeVal, {
      format,
      displayValue: options.showValue !== false,
      lineColor: options.lineColor || '#000000',
      background: options.background && options.background !== 'transparent' ? options.background : '#FFFFFF',
      width: Math.max(2, Math.round((Number(options.barWidth) || 1.8) * 1.6)),
      height: 110,
      margin: 6,
      fontSize: Math.max(16, Math.round((Number(options.fontSize) || 8) * 2.6)),
      font: 'monospace',
      textMargin: 4,
    });
  } catch {
    JsBarcode(canvas, String(value || '000000'), {
      format: 'CODE128',
      displayValue: options.showValue !== false,
      width: 3,
      height: 110,
      margin: 6,
      background: '#FFFFFF',
      lineColor: '#000000',
    });
  }
  return canvas.toDataURL('image/png');
}

/** Render QR Code to SVG markup string or PNG DataURL */
export async function renderQrSvgString(
  value: string,
  options: { color?: string; background?: string; errorLevel?: 'L' | 'M' | 'Q' | 'H' } = {}
): Promise<string> {
  try {
    return await QRCode.toString(String(value || 'SAMPLE'), {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: options.errorLevel || 'M',
      color: {
        dark: options.color || '#000000',
        light: options.background && options.background !== 'transparent' ? options.background : '#FFFFFF',
      },
    });
  } catch {
    return '';
  }
}

export async function renderQrPngDataUrl(
  value: string,
  options: { color?: string; background?: string; errorLevel?: 'L' | 'M' | 'Q' | 'H'; width?: number } = {}
): Promise<string> {
  try {
    return await QRCode.toDataURL(String(value || 'SAMPLE'), {
      margin: 1,
      width: options.width || 360,
      errorCorrectionLevel: options.errorLevel || 'M',
      color: {
        dark: options.color || '#000000',
        light: options.background && options.background !== 'transparent' ? options.background : '#FFFFFF',
      },
    });
  } catch {
    return '';
  }
}

/** Resolve text value for any template element given a product and store config */
export function resolveElementValue(
  el: LabelElement,
  product: BarcodeProductData,
  storeNameLabel: string,
  defaultCurrency = '₹'
): string {
  const currency = product.currency || defaultCurrency;
  const prefix = el.prefix || '';
  const suffix = el.suffix || '';

  let raw = '';
  switch (el.type) {
    case 'text':
      raw = el.staticText || 'Custom Text';
      break;
    case 'storeName':
      raw = el.staticText || storeNameLabel || 'My Store';
      break;
    case 'price':
      raw = `${currency}${Number(product.price || 0).toFixed(2).replace(/\.00$/, '')}`;
      break;
    case 'mrp':
      if (product.mrp !== undefined && product.mrp !== null && !isNaN(Number(product.mrp))) {
        raw = `${currency}${Number(product.mrp).toFixed(2).replace(/\.00$/, '')}`;
      } else {
        raw = '';
      }
      break;
    case 'barcode':
    case 'qrcode':
      if (el.fieldKey === 'productName') raw = product.productName;
      else if (el.fieldKey === 'price') raw = String(product.price ?? '');
      else if (el.fieldKey && product.customFields?.[el.fieldKey] !== undefined)
        raw = String(product.customFields[el.fieldKey]);
      else raw = product.productCode;
      break;
    case 'field':
      if (el.fieldKey === 'productName') raw = product.productName;
      else if (el.fieldKey === 'productCode') raw = product.productCode;
      else if (el.fieldKey === 'price')
        raw = `${currency}${Number(product.price || 0).toFixed(2).replace(/\.00$/, '')}`;
      else if (el.fieldKey === 'mrp')
        raw = product.mrp !== undefined ? `${currency}${Number(product.mrp).toFixed(2).replace(/\.00$/, '')}` : '';
      else if (el.fieldKey === 'storeName') raw = storeNameLabel || 'My Store';
      else if (el.fieldKey && product.customFields?.[el.fieldKey] !== undefined) {
        raw = String(product.customFields[el.fieldKey]);
      } else {
        raw = '';
      }
      break;
    default:
      raw = '';
  }

  if (!raw && (el.type === 'mrp' || el.type === 'field')) return '';
  return `${prefix}${raw}${suffix}`;
}

/** Expand products array by copies into flat slot items */
export function expandProductsForPrint(
  products: BarcodeProductData[],
  startSlot = 1
): Array<BarcodeProductData | null> {
  const slots: Array<BarcodeProductData | null> = [];
  const skip = Math.max(0, Math.floor(startSlot) - 1);
  for (let i = 0; i < skip; i++) {
    slots.push(null);
  }
  for (const p of products) {
    const copies = Math.max(1, Math.floor(Number(p.copies) || 1));
    for (let c = 0; c < copies; c++) {
      slots.push(p);
    }
  }
  return slots;
}

/** Escape HTML safely for print document generation */
function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Open exact-mm print window using crisp inline SVGs */
export async function printLabelsSheet(
  config: BarcodeConfigData,
  template: BarcodeTemplateData,
  products: BarcodeProductData[],
  startSlot = 1
): Promise<{ totalLabels: number; totalPages: number }> {
  const computed = calculateLayout(config);
  const expanded = expandProductsForPrint(products, startSlot);
  const totalLabels = products.reduce((sum, p) => sum + Math.max(1, Number(p.copies) || 1), 0);
  const totalPages = Math.max(1, Math.ceil(expanded.length / computed.labelsPerPage));

  // Pre-render unique QR SVGs
  const qrCache = new Map<string, string>();
  const qrElements = template.elements.filter((e) => e.type === 'qrcode');
  for (const p of products) {
    for (const el of qrElements) {
      const val = resolveElementValue(el, p, config.storeNameLabel, config.currencySymbol) || 'SAMPLE';
      const key = `${val}|${el.color}|${el.backgroundColor}|${el.qrErrorLevel}`;
      if (!qrCache.has(key)) {
        const svg = await renderQrSvgString(val, {
          color: el.color,
          background: el.backgroundColor,
          errorLevel: el.qrErrorLevel,
        });
        qrCache.set(key, svg);
      }
    }
  }

  // Scale factor if label size in template differs from computed label size
  const scaleX = computed.labelWidth / (template.labelWidth || computed.labelWidth);
  const scaleY = computed.labelHeight / (template.labelHeight || computed.labelHeight);

  const pagesHtml: string[] = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const start = pageIdx * computed.labelsPerPage;
    const pageItems = expanded.slice(start, start + computed.labelsPerPage);

    const labelsHtml = pageItems
      .map((product, slotIdx) => {
        if (!product) return '';
        const col = slotIdx % computed.columns;
        const row = Math.floor(slotIdx / computed.columns);
        const left = round2(computed.startX + col * (computed.labelWidth + computed.gapX));
        const top = round2(computed.startY + row * (computed.labelHeight + computed.gapY));

        const elementsHtml = [...template.elements]
          .sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0))
          .map((el) => {
            const ex = round2(el.x * scaleX);
            const ey = round2(el.y * scaleY);
            const ew = round2(el.width * scaleX);
            const eh = round2(el.height * scaleY);
            const rot = el.rotation ? `transform:rotate(${el.rotation}deg);` : '';

            const baseStyle = `position:absolute;left:${ex}mm;top:${ey}mm;width:${ew}mm;height:${eh}mm;box-sizing:border-box;${rot}`;

            if (el.type === 'rect') {
              return `<div style="${baseStyle}background:${el.backgroundColor || 'transparent'};border:${el.borderWidth || 0}mm solid ${el.borderColor || 'transparent'};border-radius:${el.borderRadius || 0}mm;"></div>`;
            }
            if (el.type === 'line') {
              return `<div style="${baseStyle}background:${el.backgroundColor || el.color || '#CBD5E1'};"></div>`;
            }
            if (el.type === 'barcode') {
              const val = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol);
              const fmt = product.barcodeFormat || el.barcodeFormat || config.codeGen.format || 'CODE128';
              const svg = renderBarcodeSvgString(val || product.productCode, {
                format: fmt,
                showValue: el.showValue,
                lineColor: el.color || '#000000',
                background: el.backgroundColor || '#FFFFFF',
                barWidth: el.barWidth,
                fontSize: el.fontSize,
              });
              return `<div style="${baseStyle}background:${el.backgroundColor || '#FFFFFF'};display:flex;align-items:center;justify-content:center;overflow:hidden;">${svg}</div>`;
            }
            if (el.type === 'qrcode') {
              const val = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol) || 'SAMPLE';
              const key = `${val}|${el.color}|${el.backgroundColor}|${el.qrErrorLevel}`;
              const svg = qrCache.get(key) || '';
              return `<div style="${baseStyle}background:${el.backgroundColor || '#FFFFFF'};display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;"><div style="width:100%;height:${el.qrIncludeText ? '82%' : '100%'};display:flex;align-items:center;justify-content:center;">${svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ')}</div>${el.qrIncludeText ? `<div style="font-size:${Math.max(4, (el.fontSize || 5.5) * 0.85)}pt;color:${el.color || '#000'};line-height:1;font-family:monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">${escapeHtml(val)}</div>` : ''}</div>`;
            }

            const textVal = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol);
            if (!textVal) return '';
            const fw =
              el.fontWeight === 'bold'
                ? 700
                : el.fontWeight === 'semibold'
                ? 600
                : el.fontWeight === 'medium'
                ? 500
                : 400;
            const justify =
              el.textAlign === 'center' ? 'center' : el.textAlign === 'right' ? 'flex-end' : 'flex-start';

            return `<div style="${baseStyle}display:flex;align-items:center;justify-content:${justify};text-align:${el.textAlign || 'left'};font-family:${el.fontFamily || 'Inter, Arial, sans-serif'};font-size:${el.fontSize || 8}pt;font-weight:${fw};font-style:${el.fontStyle || 'normal'};color:${el.color || '#000000'};background:${el.backgroundColor || 'transparent'};text-decoration:${el.strikethrough ? 'line-through' : 'none'};line-height:1.15;overflow:hidden;padding:0 0.5mm;white-space:${(el.maxLines || 1) > 1 ? 'normal' : 'nowrap'};word-break:break-word;">${escapeHtml(textVal)}</div>`;
          })
          .join('');

        const borderCss = config.layout.showCutGuides
          ? `border:${template.borderEnabled ? `${template.borderWidth || 0.2}mm solid ${template.borderColor || '#CBD5E1'}` : '0.2mm dashed #94A3B8'};`
          : template.borderEnabled
          ? `border:${template.borderWidth || 0.2}mm solid ${template.borderColor || '#CBD5E1'};`
          : '';

        return `<div style="position:absolute;left:${left}mm;top:${top}mm;width:${computed.labelWidth}mm;height:${computed.labelHeight}mm;background:${template.backgroundColor || '#FFFFFF'};border-radius:${config.layout.cornerRadius || 0}mm;overflow:hidden;box-sizing:border-box;${borderCss}">${elementsHtml}</div>`;
      })
      .join('');

    pagesHtml.push(`<div class="bc-page">${labelsHtml}</div>`);
  }

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Barcode Labels Print</title>
  <style>
    @page {
      size: ${computed.pageWidth}mm ${computed.pageHeight}mm;
      margin: 0mm;
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body {
      margin: 0;
      padding: 0;
      background: #F1F5F9;
      font-family: Inter, Arial, Helvetica, sans-serif;
    }
    .bc-page {
      position: relative;
      width: ${computed.pageWidth}mm;
      height: ${computed.pageHeight}mm;
      background: #FFFFFF;
      margin: 0 auto 8mm auto;
      overflow: hidden;
      page-break-after: always;
      box-shadow: 0 2px 12px rgba(15, 23, 42, 0.12);
    }
    .bc-page:last-child {
      page-break-after: auto;
    }
    .bc-toolbar {
      position: sticky;
      top: 0;
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 20px;
      background: #0B2830;
      color: #fff;
      font-size: 13px;
    }
    .bc-toolbar button {
      background: #FF5722;
      color: #fff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
      font-size: 13px;
    }
    @media print {
      html, body { background: #FFFFFF; }
      .bc-toolbar { display: none !important; }
      .bc-page { margin: 0 !important; box-shadow: none !important; }
    }
  </style>
</head>
<body>
  <div class="bc-toolbar">
    <div><strong>Barcode Print Ready</strong> &middot; ${computed.pageWidth}×${computed.pageHeight} mm (${config.orientation}) &middot; ${totalLabels} labels across ${totalPages} page(s)</div>
    <button onclick="window.print()">Print Now</button>
  </div>
  ${pagesHtml.join('')}
  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 350);
    });
  </script>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=1024,height=768');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  } else {
    throw new Error('Popup blocked! Please allow popups for this site to print labels.');
  }

  return { totalLabels, totalPages };
}

/** Generate a downloadable print-ready PDF using pdf-lib at exact mm dimensions */
export async function downloadLabelsPdf(
  config: BarcodeConfigData,
  template: BarcodeTemplateData,
  products: BarcodeProductData[],
  startSlot = 1,
  fileName = 'barcode-labels.pdf'
): Promise<{ totalLabels: number; totalPages: number }> {
  const computed = calculateLayout(config);
  const expanded = expandProductsForPrint(products, startSlot);
  const totalLabels = products.reduce((sum, p) => sum + Math.max(1, Number(p.copies) || 1), 0);
  const totalPages = Math.max(1, Math.ceil(expanded.length / computed.labelsPerPage));

  const pdfDoc = await PDFDocument.create();

  // Render each unique product label to an offscreen high-DPI canvas and embed cleanly
  const scalePx = 6; // ~152 dpi crisp vector-like look, quick generation
  const labelCache = new Map<string, any>();

  async function renderProductLabelImage(product: BarcodeProductData) {
    const cacheKey = `${product.localId || product._id || product.productCode}_${product.productName}_${product.price}_${product.mrp}_${JSON.stringify(product.customFields)}`;
    if (labelCache.has(cacheKey)) return labelCache.get(cacheKey);

    const wPx = Math.max(80, Math.round(computed.labelWidth * scalePx));
    const hPx = Math.max(50, Math.round(computed.labelHeight * scalePx));
    const canvas = document.createElement('canvas');
    canvas.width = wPx;
    canvas.height = hPx;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = template.backgroundColor || '#FFFFFF';
    ctx.fillRect(0, 0, wPx, hPx);

    const sx = wPx / (template.labelWidth || computed.labelWidth);
    const sy = hPx / (template.labelHeight || computed.labelHeight);

    const sorted = [...template.elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));

    for (const el of sorted) {
      const ex = el.x * sx;
      const ey = el.y * sy;
      const ew = el.width * sx;
      const eh = el.height * sy;

      ctx.save();
      if (el.rotation) {
        ctx.translate(ex + ew / 2, ey + eh / 2);
        ctx.rotate((el.rotation * Math.PI) / 180);
        ctx.translate(-(ex + ew / 2), -(ey + eh / 2));
      }

      if (el.type === 'rect') {
        if (el.backgroundColor && el.backgroundColor !== 'transparent') {
          ctx.fillStyle = el.backgroundColor;
          ctx.fillRect(ex, ey, ew, eh);
        }
        if (el.borderWidth && el.borderWidth > 0 && el.borderColor && el.borderColor !== 'transparent') {
          ctx.strokeStyle = el.borderColor;
          ctx.lineWidth = el.borderWidth * sx;
          ctx.strokeRect(ex, ey, ew, eh);
        }
      } else if (el.type === 'line') {
        ctx.fillStyle = el.backgroundColor || el.color || '#CBD5E1';
        ctx.fillRect(ex, ey, ew, Math.max(1, eh));
      } else if (el.type === 'barcode') {
        const val = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol);
        const fmt = product.barcodeFormat || el.barcodeFormat || config.codeGen.format || 'CODE128';
        const dataUrl = renderBarcodePngDataUrl(val || product.productCode, {
          format: fmt,
          showValue: el.showValue,
          lineColor: el.color || '#000000',
          background: el.backgroundColor || '#FFFFFF',
          barWidth: el.barWidth,
          fontSize: el.fontSize,
        });
        const img = await loadHtmlImage(dataUrl);
        if (el.backgroundColor && el.backgroundColor !== 'transparent') {
          ctx.fillStyle = el.backgroundColor;
          ctx.fillRect(ex, ey, ew, eh);
        }
        ctx.drawImage(img, ex, ey, ew, eh);
      } else if (el.type === 'qrcode') {
        const val = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol) || 'SAMPLE';
        const dataUrl = await renderQrPngDataUrl(val, {
          color: el.color || '#000000',
          background: el.backgroundColor || '#FFFFFF',
          errorLevel: el.qrErrorLevel || 'M',
          width: Math.max(200, Math.round(Math.max(ew, eh) * 1.4)),
        });
        const img = await loadHtmlImage(dataUrl);
        const qrH = el.qrIncludeText ? eh * 0.82 : eh;
        const size = Math.min(ew, qrH);
        const ox = ex + (ew - size) / 2;
        const oy = ey + (qrH - size) / 2;
        ctx.drawImage(img, ox, oy, size, size);
        if (el.qrIncludeText) {
          ctx.fillStyle = el.color || '#000000';
          ctx.font = `600 ${Math.max(8, (el.fontSize || 5.5) * 0.3527 * sy)}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(val, ex + ew / 2, ey + eh * 0.91, ew);
        }
      } else {
        const textVal = resolveElementValue(el, product, config.storeNameLabel, config.currencySymbol);
        if (textVal) {
          if (el.backgroundColor && el.backgroundColor !== 'transparent') {
            ctx.fillStyle = el.backgroundColor;
            ctx.fillRect(ex, ey, ew, eh);
          }
          const fontPx = Math.max(7, (el.fontSize || 8) * 0.352778 * sy);
          const fw =
            el.fontWeight === 'bold'
              ? '700'
              : el.fontWeight === 'semibold'
              ? '600'
              : el.fontWeight === 'medium'
              ? '500'
              : '400';
          ctx.font = `${el.fontStyle === 'italic' ? 'italic ' : ''}${fw} ${fontPx}px Arial, sans-serif`;
          ctx.fillStyle = el.color || '#000000';
          ctx.textBaseline = 'middle';
          let tx = ex + 2;
          if (el.textAlign === 'center') {
            ctx.textAlign = 'center';
            tx = ex + ew / 2;
          } else if (el.textAlign === 'right') {
            ctx.textAlign = 'right';
            tx = ex + ew - 2;
          } else {
            ctx.textAlign = 'left';
          }
          const ty = ey + eh / 2;
          ctx.fillText(textVal, tx, ty, Math.max(10, ew - 4));
          if (el.strikethrough) {
            const metrics = ctx.measureText(textVal);
            const lw = Math.min(metrics.width, ew - 4);
            const lx =
              el.textAlign === 'center'
                ? tx - lw / 2
                : el.textAlign === 'right'
                ? tx - lw
                : tx;
            ctx.strokeStyle = el.color || '#000000';
            ctx.lineWidth = Math.max(1, fontPx * 0.08);
            ctx.beginPath();
            ctx.moveTo(lx, ty);
            ctx.lineTo(lx + lw, ty);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    if (config.layout.showCutGuides || template.borderEnabled) {
      ctx.strokeStyle = template.borderEnabled ? template.borderColor || '#CBD5E1' : '#94A3B8';
      ctx.lineWidth = Math.max(1, (template.borderWidth || 0.2) * sx);
      if (!template.borderEnabled) ctx.setLineDash([4, 3]);
      ctx.strokeRect(0.5, 0.5, wPx - 1, hPx - 1);
    }

    const bytes = dataUrlToUint8Array(canvas.toDataURL('image/png'));
    const embedded = await pdfDoc.embedPng(bytes);
    labelCache.set(cacheKey, embedded);
    return embedded;
  }

  const pageWpt = computed.pageWidth * MM_TO_PT;
  const pageHpt = computed.pageHeight * MM_TO_PT;
  const labelWpt = computed.labelWidth * MM_TO_PT;
  const labelHpt = computed.labelHeight * MM_TO_PT;

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const page = pdfDoc.addPage([pageWpt, pageHpt]);
    page.drawRectangle({
      x: 0,
      y: 0,
      width: pageWpt,
      height: pageHpt,
      color: rgb(1, 1, 1),
    });

    const start = pageIdx * computed.labelsPerPage;
    const pageItems = expanded.slice(start, start + computed.labelsPerPage);

    for (let slotIdx = 0; slotIdx < pageItems.length; slotIdx++) {
      const product = pageItems[slotIdx];
      if (!product) continue;
      const col = slotIdx % computed.columns;
      const row = Math.floor(slotIdx / computed.columns);
      const xMm = computed.startX + col * (computed.labelWidth + computed.gapX);
      const yTopMm = computed.startY + row * (computed.labelHeight + computed.gapY);

      const xPt = xMm * MM_TO_PT;
      const yPt = pageHpt - (yTopMm + computed.labelHeight) * MM_TO_PT;
      const embedded = await renderProductLabelImage(product);

      page.drawImage(embedded, {
        x: xPt,
        y: yPt,
        width: labelWpt,
        height: labelHpt,
      });
    }
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { totalLabels, totalPages };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Parse Excel (.xlsx/.xls) or CSV file into headers & rows */
export async function parseSpreadsheetFile(file: File): Promise<{
  headers: string[];
  rows: Record<string, any>[];
  fileType: 'excel' | 'csv';
}> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const fileType: 'excel' | 'csv' = ext === 'csv' ? 'csv' : 'excel';
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
  const headerMatrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
  const headers = Array.isArray(headerMatrix[0])
    ? headerMatrix[0].map((h) => String(h || '').trim()).filter(Boolean)
    : rows.length > 0
    ? Object.keys(rows[0])
    : [];

  return { headers, rows, fileType };
}

/** Download sample import template (Excel or CSV) */
export function downloadSampleTemplate(
  customColumns: CustomColumn[],
  format: 'xlsx' | 'csv'
) {
  const baseHeaders = ['Product Name', 'Product Code', 'Price', 'MRP', 'Copies'];
  const extraHeaders = customColumns.map((c) => c.label);
  const headers = [...baseHeaders, ...extraHeaders];

  const sampleRow1: Record<string, any> = {
    'Product Name': 'Classic Cotton Shirt',
    'Product Code': 'PRD001001',
    Price: 1299,
    MRP: 1599,
    Copies: 4,
  };
  const sampleRow2: Record<string, any> = {
    'Product Name': 'Denim Slim Jeans',
    'Product Code': '',
    Price: 1999,
    MRP: 2499,
    Copies: 2,
  };
  customColumns.forEach((c) => {
    sampleRow1[c.label] = c.defaultValue || `Sample ${c.label}`;
    sampleRow2[c.label] = c.defaultValue || '';
  });

  const ws = XLSX.utils.json_to_sheet([sampleRow1, sampleRow2], { header: headers });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  if (format === 'csv') {
    XLSX.writeFile(wb, 'barcode-products-template.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'barcode-products-template.xlsx', { bookType: 'xlsx' });
  }
}

/** Export products to Excel or CSV */
export function exportProductsFile(
  products: BarcodeProductData[],
  customColumns: CustomColumn[],
  format: 'xlsx' | 'csv',
  fileName = 'barcode-products-export'
) {
  const rows = products.map((p) => {
    const r: Record<string, any> = {
      'Product Name': p.productName,
      'Product Code': p.productCode,
      Price: p.price,
      MRP: p.mrp ?? '',
      Currency: p.currency,
      Copies: p.copies,
      'Barcode Format': p.barcodeFormat || '',
      'Total Printed': p.printCount || 0,
      'Last Printed': p.lastPrintedAt ? new Date(p.lastPrintedAt).toLocaleString() : '',
    };
    customColumns.forEach((c) => {
      r[c.label] = p.customFields?.[c.key] ?? '';
    });
    return r;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  XLSX.writeFile(wb, `${fileName}.${format}`, { bookType: format });
}

/** Slugify custom column label into a clean key */
export function slugifyColumnKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}
