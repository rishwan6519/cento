import Device from "@/models/Device";

/**
 * Updates a device's lastConnection timestamp and ensures status is 'active'.
 * Supports lookup by serialNumber or Mongo ObjectId string.
 */
export async function touchDeviceConnection(identifier: string | null | undefined) {
  if (!identifier) return;
  try {
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
    const filter = isObjectId ? { _id: identifier } : { serialNumber: identifier };
    await Device.updateOne(filter, { 
      $set: { 
        lastConnection: new Date(),
        status: 'active'
      } 
    });
  } catch (err) {
    console.error(`[touchDeviceConnection] Failed to update heartbeat for ${identifier}:`, err);
  }
}

/**
 * Checks if a device is online based on its lastConnection timestamp.
 * Threshold: 2 minutes (120,000 ms) by default.
 */
export function isDeviceOnline(lastConnection: Date | string | null | undefined, thresholdMs = 120000): boolean {
  if (!lastConnection) return false;
  const time = new Date(lastConnection).getTime();
  if (isNaN(time)) return false;
  return (Date.now() - time) <= thresholdMs;
}

