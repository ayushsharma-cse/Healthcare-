import { NextResponse } from "next/server";
import { createAmbulanceBooking } from "@/backend/services/ambulance.service";
import { getServerSession } from "next-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = await getServerSession();
    const body = await req.json();

    const {
      patientName,
      patientPhone,
      emergencyContact,
      pickupAddress,
      pickupLat,
      pickupLng,
      destinationHospital,
      destinationLat,
      destinationLng,
      emergencyType,
      severity,
      patientNotes,
      ambulanceType,
    } = body || {};

    if (!patientName || !patientPhone || !pickupAddress || pickupLat === undefined || pickupLng === undefined) {
      return NextResponse.json(
        { message: "Patient name, phone number, and pickup location are required." },
        { status: 400 }
      );
    }

    const booking = await createAmbulanceBooking({
      patientId: (session?.user as any)?.id || undefined,
      patientName: String(patientName).trim(),
      patientPhone: String(patientPhone).trim(),
      emergencyContact: emergencyContact ? String(emergencyContact).trim() : undefined,
      pickupAddress: String(pickupAddress).trim(),
      pickupLat: Number(pickupLat),
      pickupLng: Number(pickupLng),
      destinationHospital: destinationHospital ? String(destinationHospital).trim() : undefined,
      destinationLat: destinationLat ? Number(destinationLat) : undefined,
      destinationLng: destinationLng ? Number(destinationLng) : undefined,
      emergencyType: emergencyType || "General Medical Emergency",
      severity: severity,
      patientNotes: patientNotes ? String(patientNotes).trim() : undefined,
      ambulanceType: ambulanceType,
    });

    return NextResponse.json(
      {
        message: "Ambulance requested successfully",
        booking,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/ambulances/book error:", error);
    return NextResponse.json(
      { message: error.message || "Failed to book ambulance" },
      { status: 500 }
    );
  }
}
