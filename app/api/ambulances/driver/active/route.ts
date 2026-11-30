import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { AmbulanceBookingStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const identifier = searchParams.get("identifier"); // licensePlate or contactNumber or ambulanceId

    if (!identifier) {
      return NextResponse.json(
        { message: "License plate, contact number, or ambulance ID required" },
        { status: 400 }
      );
    }

    const clean = identifier.trim();

    const ambulance = await prisma.ambulance.findFirst({
      where: {
        OR: [
          { id: clean },
          { licensePlate: clean.toUpperCase() },
          { contactNumber: clean },
        ],
      },
      include: {
        hospital: { select: { id: true, name: true, phone: true } },
      },
    });

    if (!ambulance) {
      return NextResponse.json({ message: "Ambulance not found with provided identifier" }, { status: 404 });
    }

    // Find active booking for this ambulance (not completed or cancelled)
    const activeBooking = await prisma.ambulanceBooking.findFirst({
      where: {
        ambulanceId: ambulance.id,
        status: {
          in: [
            AmbulanceBookingStatus.ASSIGNED,
            AmbulanceBookingStatus.EN_ROUTE_PICKUP,
            AmbulanceBookingStatus.ARRIVED_PICKUP,
            AmbulanceBookingStatus.TRANSPORTING,
          ],
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ ambulance, activeBooking }, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/ambulances/driver/active error:", error);
    return NextResponse.json({ message: error.message || "Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { ambulanceId, isAvailable } = body || {};

    if (!ambulanceId || isAvailable === undefined) {
      return NextResponse.json({ message: "ambulanceId and isAvailable are required" }, { status: 400 });
    }

    const updated = await prisma.ambulance.update({
      where: { id: ambulanceId },
      data: { isAvailable: Boolean(isAvailable) },
    });

    return NextResponse.json(
      { message: `Ambulance availability set to ${updated.isAvailable}`, ambulance: updated },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/ambulances/driver/active error:", error);
    return NextResponse.json({ message: error.message || "Server Error" }, { status: 500 });
  }
}
