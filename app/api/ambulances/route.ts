import { NextResponse } from "next/server";
import { getAmbulances, createAmbulance } from "@/backend/services/ambulance.service";
import { VehicleCategory } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const region = searchParams.get("region") || undefined;
    const search = searchParams.get("search") || undefined;
    const category = searchParams.get("category") as VehicleCategory | undefined;
    const available = searchParams.get("available");
    const hospitalId = searchParams.get("hospitalId") || undefined;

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
      search,
      category,
      isAvailable,
      hospitalId,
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
      baseCity,
      category,
      vehicleModel,
      driverLicenseUrl,
      vehicleRcUrl,
      insuranceUrl,
      hospitalId,
      isPhoneVerified,
    } = body || {};

    const plate = licensePlate || `UK${Math.floor(10 + Math.random() * 89)}TA${Math.floor(1000 + Math.random() * 9000)}`;

    if (!driverName || !contactNumber || !region) {
      return NextResponse.json(
        { message: "Driver name, contact number, and region are required." },
        { status: 400 }
      );
    }

    // Security Check: Verify phone verification was not spoofed
    const cleanDigits = String(contactNumber).replace(/[^0-9]/g, "").slice(-10);
    const isVerifiedInSession = Boolean(global.__verifiedPhones?.has(cleanDigits));

    if (!isPhoneVerified || !isVerifiedInSession) {
      return NextResponse.json(
        { message: "Mobile number has not been verified via SMS OTP. Please complete verification." },
        { status: 403 }
      );
    }

    const newAmbulance = await createAmbulance({
      driverName,
      licensePlate: plate,
      contactNumber,
      region,
      baseCity,
      category,
      vehicleModel,
      driverLicenseUrl,
      vehicleRcUrl,
      insuranceUrl,
      hospitalId,
      isPhoneVerified: Boolean(isPhoneVerified),
    });

    return NextResponse.json(newAmbulance, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/ambulances error:", e);
    if (e.message && e.message.includes("already registered")) {
      return NextResponse.json(
        { message: e.message },
        { status: 409 }
      );
    }
    if (e.code === "P2002") {
      return NextResponse.json(
        { message: "A vehicle with this license plate already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: e.message || "Internal Server Error" }, { status: 500 });
  }
}
