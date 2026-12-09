import Device from "@/models/Device";
import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import mongoose from "mongoose";
import { touchDeviceConnection, isDeviceOnline } from "@/lib/deviceHeartbeat";

export async function GET(req: NextRequest) {
    try {
        await connectToDatabase();

        const { searchParams } = new URL(req.url);
        const serialNumber = searchParams.get("serialNumber");
        const isPing = searchParams.get("ping") === "true";
        if (isPing && serialNumber) {
            await touchDeviceConnection(serialNumber);
        }

        if (!serialNumber) {
            return NextResponse.json(
                { success: false, message: "Missing serialNumber" },
                { status: 400 }
            );
        }
        const device = await Device.findOne({ serialNumber });
        if (!device) {
            return NextResponse.json(
                { success: false, message: "Device not found" },
                { status: 404 }
            );
        }

        const now = new Date();
        const lastConnection = device.lastConnection;
        const online = isDeviceOnline(lastConnection);
        const status = online ? "online" : "offline";

        return NextResponse.json({
            success: true,
            status,
            isOnline: online,
            lastConnection,
            device: {
                name: device.name,
                serialNumber: device.serialNumber,
                typeId: device.typeId,
                imageUrl: device.imageUrl,
                color: device.color,
                status: device.status
            }
        });
    } catch (error) {
        return NextResponse.json(
            { 
                success: false, 
                message: "Server error", 
                error: typeof error === "object" && error !== null && "message" in error ? (error as any).message : String(error)
            },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        await connectToDatabase();
        const body = await req.json().catch(() => ({}));
        const serialNumber = body.serialNumber;
        if (!serialNumber) {
            return NextResponse.json({ success: false, message: "Missing serialNumber" }, { status: 400 });
        }
        await touchDeviceConnection(serialNumber);
        return NextResponse.json({ success: true, message: "Heartbeat acknowledged", status: "online", isOnline: true });
    } catch (error) {
        return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
    }
}
