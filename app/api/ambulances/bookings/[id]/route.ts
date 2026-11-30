import { NextResponse } from "next/server";
import { getAmbulanceBookingById } from "@/backend/services/ambulance.service";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    if (!id) {
      return NextResponse.json({ message: "Booking ID is required" }, { status: 400 });
    }

    const booking = await getAmbulanceBookingById(id);
    if (!booking) {
      return NextResponse.json({ message: "Booking not found" }, { status: 404 });
    }

    return NextResponse.json(booking, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/ambulances/bookings/[id] error:", error);
    return NextResponse.json(
      { message: error.message || "Failed to fetch booking" },
      { status: 500 }
    );
  }
}
