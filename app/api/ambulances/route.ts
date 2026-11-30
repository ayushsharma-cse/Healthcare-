import { NextResponse } from "next/server";
import { getAmbulances, createAmbulance } from "@/backend/services/ambulance.service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const region = searchParams.get("region") || undefined;
    const available = searchParams.get("available");
    const hospitalId = searchParams.get("hospitalId") || undefined;
    const type = searchParams.get("type") as any || undefined;
    const status = searchParams.get("status") || undefined;

    const isAvailable =
      available === null
        ? undefined
        : available?.toLowerCase() === "true"
        ? true
        : available?.toLowerCase() === "false"
        ? false
        : undefined;

    const ambulances = await getAmbulances({
      region,
      isAvailable,
      hospitalId,
      type,
      status,
    });

    return NextResponse.json(ambulances, { status: 200 });
  } catch (e) {
    console.error("GET /api/ambulances error:", e);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      driverName,
      licensePlate,
      contactNumber,
      region,
      type,
      vehicleModel,
      equipment,
      drivingLicenseNumber,
      drivingLicenseUrl,
      rcDocumentUrl,
      vehiclePhotoUrl,
      hospitalId,
      currentLat,
      currentLng,
    } = body || {};

    if (!driverName || !licensePlate || !contactNumber || !region) {
      return NextResponse.json(
        { message: "Driver name, license plate, contact number, and region are required." },
        { status: 400 }
      );
    }

    const newAmbulance = await createAmbulance({
      driverName,
      licensePlate,
      contactNumber,
      region,
      type,
      vehicleModel,
      equipment,
      drivingLicenseNumber,
      drivingLicenseUrl,
      rcDocumentUrl,
      vehiclePhotoUrl,
      hospitalId,
      currentLat: currentLat ? Number(currentLat) : undefined,
      currentLng: currentLng ? Number(currentLng) : undefined,
    });

    return NextResponse.json(newAmbulance, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/ambulances error:", e);
    if (e.code === "P2002") {
      return NextResponse.json(
        { message: "An ambulance with this license plate already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: e.message || "Internal Server Error" }, { status: 500 });
  }
}
