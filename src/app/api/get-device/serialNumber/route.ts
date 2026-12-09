import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Device from '@/models/Device';
import { DeviceType } from '@/models/DeviceTypes';
import { touchDeviceConnection } from '@/lib/deviceHeartbeat';
import "@/models/DeviceTypes"




export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const serialNumber = req.nextUrl.searchParams.get('serialNumber');
    console.log("Received serial number:", serialNumber);
    if (serialNumber) await touchDeviceConnection(serialNumber);

    if (!serialNumber) {
      return NextResponse.json(
        { error: 'Serial number is required' },
        { status: 400 }
      );
    }

    // Populate `type` field details
    const device = await Device.findOne({ serialNumber: serialNumber }).populate('typeId');
    

    if (!device) {
      return NextResponse.json(
        { error: 'Device not found with this serial number' },
        { status: 404 }
      );
    }
    
    console.log( "Device found: ", device.typeId._id);

    return NextResponse.json({
      success: true,
      deviceData: {
        id: device._id,
        name: device.name,
        serialNumber: device.serialNumber,
        imageUrl: device.imageUrl,
        color: device.color,
        status: device.status,
        type: {
          id: (device.typeId as any)._id,
          name: (device.typeId as any).name,
          handMovements: (device.typeId as any).handMovements,
          bodyMovements: (device.typeId as any).bodyMovements,
          screenSize: (device.typeId as any).screenSize
        }
      }
    });

  } catch (error: any) {
    console.error('Error fetching device:', error);
    return NextResponse.json(
      { error: 'Failed to fetch device' },
      { status: 500 }
    );
  }
}
