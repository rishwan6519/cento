import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import BarcodeProduct from '@/models/BarcodeProduct';
import BarcodeConfig from '@/models/BarcodeConfig';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const sp = req.nextUrl.searchParams;
    const ownerId = sp.get('ownerId') || '';
    const scope = sp.get('scope') === 'central' ? 'central' : 'store';
    const storeId = sp.get('storeId') || '';
    const search = (sp.get('search') || '').trim();
    const limit = Math.min(Number(sp.get('limit')) || 500, 2000);

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const filter: any = { ownerId, scope };
    if (storeId) {
      filter.storeId = storeId;
    }

    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ productName: rx }, { productCode: rx }];
    }

    const products = await BarcodeProduct.find(filter)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ success: true, data: products });
  } catch (error: any) {
    console.error('[GET /api/barcode/products]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to fetch products' },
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
      scope = 'store',
      products,
      product,
      nextSequence,
      upsertByCode = false,
    } = body;

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const normalizedScope: 'central' | 'store' = scope === 'central' ? 'central' : 'store';
    const list: any[] = Array.isArray(products) ? products : product ? [product] : [];

    if (list.length === 0) {
      return NextResponse.json(
        { success: false, message: 'At least one product is required' },
        { status: 400 }
      );
    }

    const savedProducts: any[] = [];

    for (const item of list) {
      const productName = String(item.productName || '').trim();
      const productCode = String(item.productCode || '').trim();
      if (!productName || !productCode) continue;

      const doc = {
        ownerId,
        customerId: customerId || undefined,
        storeId: storeId || '',
        scope: normalizedScope,
        productName,
        productCode,
        price: Number(item.price) || 0,
        mrp:
          item.mrp !== undefined && item.mrp !== '' && item.mrp !== null
            ? Number(item.mrp)
            : undefined,
        currency: item.currency || '₹',
        copies: Math.max(1, Number(item.copies) || 1),
        barcodeFormat: item.barcodeFormat || undefined,
        customFields: item.customFields && typeof item.customFields === 'object' ? item.customFields : {},
        source: ['manual', 'csv', 'excel'].includes(item.source) ? item.source : 'manual',
      };

      if (upsertByCode) {
        const upserted = await BarcodeProduct.findOneAndUpdate(
          { ownerId, scope: normalizedScope, storeId: storeId || '', productCode },
          { $set: doc },
          { new: true, upsert: true }
        ).lean();
        savedProducts.push(upserted);
      } else {
        const created = await BarcodeProduct.create(doc);
        savedProducts.push(created.toObject());
      }
    }

    // Advance sequence if provided
    if (typeof nextSequence === 'number' && nextSequence > 0) {
      await BarcodeConfig.findOneAndUpdate(
        { ownerId, scope: normalizedScope, storeId: storeId || '' },
        { $set: { 'codeGen.nextSequence': nextSequence } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: Array.isArray(products) ? savedProducts : savedProducts[0],
        count: savedProducts.length,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[POST /api/barcode/products]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to save product(s)' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const productId = body._id || body.id;

    if (!productId) {
      return NextResponse.json(
        { success: false, message: 'Product id is required' },
        { status: 400 }
      );
    }

    const update: Record<string, any> = {};
    const fields = [
      'productName',
      'productCode',
      'price',
      'mrp',
      'currency',
      'copies',
      'barcodeFormat',
      'customFields',
    ];
    for (const f of fields) {
      if (body[f] !== undefined) update[f] = body[f];
    }
    if (update.copies !== undefined) {
      update.copies = Math.max(1, Number(update.copies) || 1);
    }
    if (update.price !== undefined) {
      update.price = Number(update.price) || 0;
    }

    const updated = await BarcodeProduct.findByIdAndUpdate(
      productId,
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Product not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('[PUT /api/barcode/products]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update product' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await connectToDatabase();
    const sp = req.nextUrl.searchParams;
    const id = sp.get('id');
    const idsParam = sp.get('ids');

    if (idsParam) {
      const ids = idsParam.split(',').map((x) => x.trim()).filter(Boolean);
      if (ids.length === 0) {
        return NextResponse.json({ success: false, message: 'No ids provided' }, { status: 400 });
      }
      await BarcodeProduct.deleteMany({ _id: { $in: ids } });
      return NextResponse.json({ success: true, deleted: ids.length });
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Product id is required' },
        { status: 400 }
      );
    }

    await BarcodeProduct.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (error: any) {
    console.error('[DELETE /api/barcode/products]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete product' },
      { status: 500 }
    );
  }
}
