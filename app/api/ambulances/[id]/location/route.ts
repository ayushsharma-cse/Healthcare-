import { NextResponse } from "next/server";
import { updateAmbulanceLocation } from "@/backend/services/ambulance.service";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const { lat, lng } = body || {};

    if (!id || lat === undefined || lng === undefined) {
      return NextResponse.json({ message: "Ambulance ID, lat, and lng are required" }, { status: 400 });
    }

    const updated = await updateAmbulanceLocation(id, Number(lat), Number(lng));

    return NextResponse.json(
      { message: "Location updated", currentLat: updated.currentLat, currentLng: updated.currentLng },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/ambulances/[id]/location error:", error);
    return NextResponse.json({ message: error.message || "Failed to update location" }, { status: 500 });
  }
}
