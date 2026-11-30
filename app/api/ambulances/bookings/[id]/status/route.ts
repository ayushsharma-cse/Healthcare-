import { NextResponse } from "next/server";
import { updateAmbulanceBookingStatus } from "@/backend/services/ambulance.service";
import { AmbulanceBookingStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const { status, cancellationReason } = body || {};

    if (!id || !status) {
      return NextResponse.json({ message: "ID and status are required" }, { status: 400 });
    }

    if (!Object.values(AmbulanceBookingStatus).includes(status)) {
      return NextResponse.json(
        { message: `Invalid status. Valid values: ${Object.values(AmbulanceBookingStatus).join(", ")}` },
        { status: 400 }
      );
    }

    const updated = await updateAmbulanceBookingStatus(id, status, cancellationReason);

    return NextResponse.json(
      { message: `Booking status updated to ${status}`, booking: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("PATCH /api/ambulances/bookings/[id]/status error:", error);
    return NextResponse.json(
      { message: error.message || "Failed to update status" },
      { status: 500 }
    );
  }
}
