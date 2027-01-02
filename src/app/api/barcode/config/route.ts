import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import BarcodeConfig from '@/models/BarcodeConfig';

function resolveScopeParams(req: NextRequest, body?: any) {
  const sp = req.nextUrl.searchParams;
  const ownerId = body?.ownerId || sp.get('ownerId') || '';
  const scope: 'central' | 'store' =
    (body?.scope || sp.get('scope')) === 'central' ? 'central' : 'store';
  const storeId = body?.storeId ?? sp.get('storeId') ?? (scope === 'store' ? ownerId : '');
  const customerId = body?.customerId ?? sp.get('customerId') ?? '';
  return { ownerId, scope, storeId, customerId };
}

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const { ownerId, scope, storeId, customerId } = resolveScopeParams(req);

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const query: any = { ownerId, scope };
    if (storeId) query.storeId = storeId;
    else query.storeId = { $in: [null, ''] };

    let config = await BarcodeConfig.findOne(query).lean();

    if (!config) {
      const created = await BarcodeConfig.create({
        ownerId,
        customerId: customerId || undefined,
        storeId: storeId || '',
        scope,
        setupCompleted: false,
        paperPreset: 'A4',
        paperWidth: 210,
        paperHeight: 297,
        orientation: 'portrait',
        margins: { top: 10, bottom: 10, left: 8, right: 8 },
        layout: {
          mode: 'fit',
          fitSubMode: 'by_grid',
          labelWidth: 62,
          labelHeight: 32,
          columns: 3,
          rows: 8,
          gapX: 3,
          gapY: 3,
          offsetX: 0,
          offsetY: 0,
          showCutGuides: true,
          cornerRadius: 1.5,
          centerOnPage: true,
        },
        customColumns: [
          { key: 'brand', label: 'Brand', type: 'text', defaultValue: '' },
          { key: 'category', label: 'Category', type: 'text', defaultValue: '' },
        ],
        currencySymbol: '₹',
        storeNameLabel: scope === 'central' ? 'Central Retail HQ' : 'My Store',
        codeGen: {
          prefix: 'PRD',
          format: 'CODE128',
          mode: 'sequential',
          digits: 6,
          nextSequence: 1001,
          suffix: '',
        },
      });
      config = created.toObject();
    }

    return NextResponse.json({ success: true, data: config });
  } catch (error: any) {
    console.error('[GET /api/barcode/config]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to load barcode config' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { ownerId, scope, storeId, customerId } = resolveScopeParams(req, body);

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const filter: any = { ownerId, scope, storeId: storeId || '' };
    const allowedFields: Record<string, any> = {};

    const copyIfDefined = (key: string) => {
      if (body[key] !== undefined) allowedFields[key] = body[key];
    };

    copyIfDefined('setupCompleted');
    copyIfDefined('paperPreset');
    copyIfDefined('paperWidth');
    copyIfDefined('paperHeight');
    copyIfDefined('orientation');
    copyIfDefined('margins');
    copyIfDefined('layout');
    copyIfDefined('customColumns');
    copyIfDefined('currencySymbol');
    copyIfDefined('storeNameLabel');
    copyIfDefined('codeGen');
    copyIfDefined('activeTemplateId');
    if (customerId) allowedFields.customerId = customerId;

    const updated = await BarcodeConfig.findOneAndUpdate(
      filter,
      { $set: allowedFields, $setOnInsert: { ownerId, scope, storeId: storeId || '' } },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('[PUT /api/barcode/config]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to save barcode config' },
      { status: 500 }
    );
  }
}
