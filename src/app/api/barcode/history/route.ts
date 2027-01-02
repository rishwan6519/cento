import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import BarcodePrintHistory from '@/models/BarcodePrintHistory';
import BarcodeProduct from '@/models/BarcodeProduct';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const sp = req.nextUrl.searchParams;
    const ownerId = sp.get('ownerId') || '';
    const scope = sp.get('scope') === 'central' ? 'central' : 'store';
    const storeId = sp.get('storeId') || '';
    const search = (sp.get('search') || '').trim();
    const limit = Math.min(Number(sp.get('limit')) || 100, 300);

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const filter: any = { ownerId, scope };
    if (storeId) filter.storeId = storeId;

    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { jobName: rx },
        { templateName: rx },
        { 'products.productName': rx },
        { 'products.productCode': rx },
      ];
    }

    const history = await BarcodePrintHistory.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ success: true, data: history });
  } catch (error: any) {
    console.error('[GET /api/barcode/history]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to fetch history' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const {
      ownerId,
      customerId,
      storeId = '',
      storeName = '',
      scope = 'store',
      jobName,
      actionType = 'print',
      printedByName = '',
      paperPreset,
      paperWidth,
      paperHeight,
      orientation,
      margins,
      layoutSnapshot,
      templateName,
      templateSnapshot,
      startSlot = 1,
      totalLabels,
      totalPages,
      products = [],
    } = body;

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const created = await BarcodePrintHistory.create({
      ownerId,
      customerId: customerId || undefined,
      storeId: storeId || '',
      storeName,
      scope: scope === 'central' ? 'central' : 'store',
      jobName: jobName?.trim() || `Barcode Batch ${new Date().toLocaleDateString()}`,
      actionType: ['print', 'pdf', 'saved'].includes(actionType) ? actionType : 'print',
      printedByName,
      paperPreset: paperPreset || 'A4',
      paperWidth: Number(paperWidth) || 210,
      paperHeight: Number(paperHeight) || 297,
      orientation: orientation === 'landscape' ? 'landscape' : 'portrait',
      margins: margins || { top: 10, bottom: 10, left: 8, right: 8 },
      layoutSnapshot: layoutSnapshot || {
        mode: 'fit',
        labelWidth: 62,
        labelHeight: 32,
        columns: 3,
        rows: 8,
        gapX: 3,
        gapY: 3,
      },
      templateName: templateName || 'Default Label',
      templateSnapshot,
      startSlot: Math.max(1, Number(startSlot) || 1),
      totalLabels: Number(totalLabels) || 0,
      totalPages: Math.max(1, Number(totalPages) || 1),
      products: Array.isArray(products) ? products : [],
    });

    // Update print counts and lastPrintedAt on matching saved products
    if (Array.isArray(products) && products.length > 0 && actionType !== 'saved') {
      const now = new Date();
      for (const p of products) {
        if (p.productId && /^[0-9a-fA-F]{24}$/.test(String(p.productId))) {
          await BarcodeProduct.findByIdAndUpdate(p.productId, {
            $inc: { printCount: Math.max(1, Number(p.copies) || 1) },
            $set: { lastPrintedAt: now },
          });
        }
      }
    }

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/barcode/history]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to save print history' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await connectToDatabase();
    const id = req.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json(
        { success: false, message: 'History id is required' },
        { status: 400 }
      );
    }

    await BarcodePrintHistory.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'History record deleted' });
  } catch (error: any) {
    console.error('[DELETE /api/barcode/history]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete history record' },
      { status: 500 }
    );
  }
}
