import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import AssignedDevice from '@/models/AssignDevice';
import Device from '@/models/Device';
import { DeviceType } from '@/models/DeviceTypes';
import User from '@/models/User';
import { isDeviceOnline } from '@/lib/deviceHeartbeat';

export async function GET(request: Request) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const customerId = searchParams.get('customerId');
    console.log('User ID:', userId);

    const assignedBy = searchParams.get('assignedBy');

    if (!userId && !customerId && !assignedBy) {
      return NextResponse.json({
        success: false,
        message: 'userId, customerId or assignedBy is required'
      }, { status: 400 });
    }

    const query: any = { status: 'active' };
    if (userId) {
      const requestingUser = await User.findById(userId);
      if (requestingUser && (requestingUser.role === 'account_admin' || requestingUser.role === 'admin')) {
        const relatedUsers = await User.find({
          $or: [
            { _id: requestingUser._id },
            { controllerId: requestingUser._id },
            ...(requestingUser.customerId ? [{ customerId: requestingUser.customerId }] : []),
            { createdBy: requestingUser._id }
          ]
        }).select('_id');
        const userIds = relatedUsers.map(u => u._id);

        let deviceIds: any[] = [];
        if (requestingUser.customerId) {
          const customerDevices = await Device.find({ customerId: requestingUser.customerId }).select('_id');
          deviceIds = customerDevices.map(d => d._id);
        }

        query.$or = [
          { userId: { $in: userIds } },
          ...(deviceIds.length > 0 ? [{ deviceId: { $in: deviceIds } }] : [])
        ];
      } else {
        query.userId = userId;
      }
    } else if (assignedBy) {
      query.assignedBy = assignedBy;
    } else if (customerId) {
      // Find all users (stores) belonging to this customer
      const customerUsers = await User.find({ customerId }).select('_id');
      const userIds = customerUsers.map(u => u._id);

      // Find all devices belonging to this customer
      const customerDevices = await Device.find({ customerId }).select('_id');
      const deviceIds = customerDevices.map(d => d._id);

      query.$or = [
        { userId: { $in: userIds } },
        { deviceId: { $in: deviceIds } }
      ];
    }

    const assignments = await AssignedDevice.find(query)
      .populate({
        path: 'deviceId',
        model: Device,
        select: 'name serialNumber status imageUrl color typeId lastConnection',
        populate: {
          path: 'typeId',
          model: DeviceType,
          select: 'name type '
        }
      })
      .populate({
        path: 'userId',
        model: User,
        select: 'username storeName storeLocation'
      });


    console.log('Assignments:', assignments);


    if (!assignments || assignments.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'No assigned devices found for this user'


      },);
    }

    return NextResponse.json({
      success: true,
      data: assignments.map(a => {
        const obj = a.toObject();
        if (obj.deviceId) {
          const online = isDeviceOnline(obj.deviceId.lastConnection);
          obj.deviceId.isOnline = online;
          obj.deviceId.status = online ? 'online' : 'offline';
        }
        return obj;
      })
    });
  } catch (error) {
    console.error('Error in get-assigned-devices:', error);
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to fetch assigned devices'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await connectToDatabase();
    const body = await request.json();

    const { userId, deviceId, assignedBy, status } = body;

    // Validate device exists
    const device = await Device.findById(deviceId);
    if (!device) {
      return NextResponse.json({
        success: false,
        message: 'Device not found'
      }, { status: 404 });
    }

    // Check if device is already assigned
    const existingAssignment = await AssignedDevice.findOne({
      deviceId,
      status: 'active'
    });

    if (existingAssignment) {
      return NextResponse.json({
        success: false,
        message: 'Device is already assigned to another user'
      }, { status: 400 });
    }

    // Create new assignment with proper ObjectId types
    const assignment = await AssignedDevice.create({
      userId,
      deviceId,
      assignedBy,
      status: status || 'active'
    });

    // Populate device details in response
    const populatedAssignment = await AssignedDevice.findById(assignment._id).populate({
      path: 'deviceId',
      model: Device,
      select: 'name serialNumber status imageUrl color typeId',
      populate: {
        path: 'typeId',
        model: DeviceType,
        select: 'name'
      }
    });

    return NextResponse.json({
      success: true,
      data: populatedAssignment
    });
  } catch (error) {
    console.error('Error in assign-device:', error);
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to assign device'
    }, { status: 500 });
  }
}


export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();
    // Read from JSON body (not query params)
    const body = await request.json();
    const { deviceId, userId } = body;

    if (!deviceId) {
      return NextResponse.json({
        success: false,
        message: 'deviceId is required'
      }, { status: 400 });
    }

    // Find the active assignment for this device (optionally scoped to userId)
    const query: any = { deviceId, status: 'active' };
    if (userId) query.userId = userId;

    const assignment = await AssignedDevice.findOne(query);

    if (!assignment) {
      return NextResponse.json({
        success: false,
        message: 'Active assignment not found for this device'
      }, { status: 404 });
    }

    // Mark as inactive (soft delete) instead of hard delete for audit
    assignment.status = 'inactive';
    await assignment.save();

    return NextResponse.json({
      success: true,
      message: 'Device disconnected successfully'
    });
  } catch (error) {
    console.error('Error in DELETE assigned device:', error);
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to disconnect assigned device'
    }, { status: 500 });
  }
}