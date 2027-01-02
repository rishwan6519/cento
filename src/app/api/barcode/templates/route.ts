import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import BarcodeTemplate from '@/models/BarcodeTemplate';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    const sp = req.nextUrl.searchParams;
    const ownerId = sp.get('ownerId') || '';
    const scope = sp.get('scope') === 'central' ? 'central' : 'store';
    const customerId = sp.get('customerId') || '';
    const storeId = sp.get('storeId') || '';

    if (!ownerId) {
      return NextResponse.json(
        { success: false, message: 'ownerId is required' },
        { status: 400 }
      );
    }

    const orClauses: any[] = [{ ownerId, scope }];
    if (storeId && scope === 'store') {
      orClauses.push({ storeId });
    }
    if (customerId && scope === 'store') {
      // Allow stores to use templates shared by Central Admin
      orClauses.push({ customerId, scope: 'central', sharedWithStores: true });
    }

    const templates = await BarcodeTemplate.find({ $or: orClauses })
      .sort({ isDefault: -1, updatedAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: templates });
  } catch (error: any) {
    console.error('[GET /api/barcode/templates]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to fetch templates' },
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
      storeId,
      scope = 'store',
      name,
      description,
      labelWidth,
      labelHeight,
      backgroundColor,
      borderEnabled,
      borderColor,
      borderWidth,
      elements,
      isDefault,
      sharedWithStores,
    } = body;

    if (!ownerId || !name?.trim()) {
      return NextResponse.json(
        { success: false, message: 'ownerId and template name are required' },
        { status: 400 }
      );
    }

    if (isDefault) {
      await BarcodeTemplate.updateMany({ ownerId, scope }, { $set: { isDefault: false } });
    }

    const created = await BarcodeTemplate.create({
      ownerId,
      customerId: customerId || undefined,
      storeId: storeId || '',
      scope: scope === 'central' ? 'central' : 'store',
      name: name.trim(),
      description: description || '',
      labelWidth: Number(labelWidth) || 62,
      labelHeight: Number(labelHeight) || 32,
      backgroundColor: backgroundColor || '#FFFFFF',
      borderEnabled: borderEnabled !== undefined ? Boolean(borderEnabled) : true,
      borderColor: borderColor || '#CBD5E1',
      borderWidth: Number(borderWidth ?? 0.2),
      elements: Array.isArray(elements) ? elements : [],
      isDefault: Boolean(isDefault),
      sharedWithStores: Boolean(sharedWithStores),
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/barcode/templates]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create template' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectToDatabase();
    const body = await req.json();
    const { _id, id, ownerId, scope } = body;
    const templateId = _id || id;

    if (!templateId) {
      return NextResponse.json(
        { success: false, message: 'Template id is required' },
        { status: 400 }
      );
    }

    const update: Record<string, any> = {};
    const fields = [
      'name',
      'description',
      'labelWidth',
      'labelHeight',
      'backgroundColor',
      'borderEnabled',
      'borderColor',
      'borderWidth',
      'elements',
      'isDefault',
      'sharedWithStores',
    ];
    for (const f of fields) {
      if (body[f] !== undefined) update[f] = body[f];
    }

    if (body.isDefault && ownerId) {
      await BarcodeTemplate.updateMany(
        { ownerId, scope: scope === 'central' ? 'central' : 'store', _id: { $ne: templateId } },
        { $set: { isDefault: false } }
      );
    }

    const updated = await BarcodeTemplate.findByIdAndUpdate(
      templateId,
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Template not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('[PUT /api/barcode/templates]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to update template' },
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
        { success: false, message: 'Template id is required' },
        { status: 400 }
      );
    }

    await BarcodeTemplate.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: 'Template deleted' });
  } catch (error: any) {
    console.error('[DELETE /api/barcode/templates]', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to delete template' },
      { status: 500 }
    );
  }
}
