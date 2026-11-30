// app/api/super-admin/ambulances/verify/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { verifyAmbulanceData } from "@/backend/services/vehicle-verification.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ message: "Ambulance ID is required" }, { status: 400 });
    }

    const ambulance = await prisma.ambulance.findUnique({
      where: { id },
      include: {
        hospital: { select: { name: true, city: true } },
      },
    });

    if (!ambulance) {
      return NextResponse.json({ message: "Ambulance not found" }, { status: 404 });
    }

    const verification = verifyAmbulanceData({
      licensePlate: ambulance.licensePlate,
      drivingLicenseNumber: ambulance.drivingLicenseNumber,
      region: ambulance.region,
      driverName: ambulance.driverName,
      hasDLDocument: Boolean(ambulance.drivingLicenseUrl),
      hasRCDocument: Boolean(ambulance.rcDocumentUrl),
      hasPhoto: Boolean(ambulance.vehiclePhotoUrl),
      equipmentCount: Array.isArray(ambulance.equipment) ? ambulance.equipment.length : 0,
    });

    return NextResponse.json({
      ambulance: {
        id: ambulance.id,
        driverName: ambulance.driverName,
        licensePlate: ambulance.licensePlate,
        region: ambulance.region,
        contactNumber: ambulance.contactNumber,
        status: ambulance.status,
        hospital: ambulance.hospital?.name,
      },
      verification,
    });
  } catch (error: any) {
    console.error("Error running automated verification:", error);
    return NextResponse.json({ message: error.message || "Verification failed" }, { status: 500 });
  }
}
