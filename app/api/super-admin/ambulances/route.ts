import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

// In-memory fallback support when DB is offline
declare global {
  var __memoryAmbulances: any[] | undefined;
}

// GET — Fetch pending and recent vehicles with full documents & category
export async function GET(req: Request) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    const userRole = session?.user?.role;

    if (!session || userRole !== "SUPER_ADMIN") {
      return NextResponse.json({ message: "Unauthorized. Super Admin access required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "PENDING_REVIEW";

    const memList = (global.__memoryAmbulances || []).filter((v) =>
      status === "ALL" ? true : v.status === status
    );

    try {
      const dbVehicles = await prisma.ambulance.findMany({
        where: status === "ALL" ? undefined : { status: status as any },
        include: {
          hospital: { select: { id: true, name: true, city: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      // Merge DB records and in-memory submissions (deduplicating by licensePlate)
      const existingPlates = new Set(dbVehicles.map((v) => v.licensePlate));
      const unpersistedMem = memList.filter((v) => !existingPlates.has(v.licensePlate));

      return NextResponse.json([...unpersistedMem, ...dbVehicles]);
    } catch (dbErr) {
      console.warn("[Super Admin] DB offline, reading from in-memory store:", (dbErr as any)?.message);
      return NextResponse.json(memList);
    }
  } catch (error) {
    console.error("Error fetching vehicles in super-admin:", error);
    return NextResponse.json(
      { message: "Failed to fetch vehicles", error: (error as any).message },
      { status: 500 }
    );
  }
}

// POST — Approve or Reject vehicle with audit verification log
export async function POST(req: Request) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    const userRole = session?.user?.role;

    if (!session || userRole !== "SUPER_ADMIN") {
      return NextResponse.json({ message: "Unauthorized. Super Admin access required." }, { status: 403 });
    }

    const reviewerEmail = session.user?.email || "superadmin@healthcare.gov";
    const { ambulanceId, action, rejectionReason } = await req.json();

    if (!ambulanceId || !action) {
      return NextResponse.json({ msg: "Missing required fields" }, { status: 400 });
    }

    const newStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";

    try {
      const updated = await prisma.ambulance.update({
        where: { id: ambulanceId },
        data: {
          status: newStatus,
          reviewedBy: reviewerEmail,
          reviewedAt: new Date(),
          rejectionReason: action === "REJECT" ? rejectionReason || "Documents or details unverified" : null,
        },
        include: {
          hospital: { select: { name: true } },
        },
      });

      return NextResponse.json({
        msg: `Vehicle ${action === "APPROVE" ? "approved" : "rejected"} successfully`,
        vehicle: updated,
      });
    } catch (dbErr) {
      console.warn("[Super Admin] DB offline, updating vehicle in in-memory store:", (dbErr as any)?.message);
      const list = global.__memoryAmbulances || [];
      const vehicle = list.find((v) => v.id === ambulanceId);

      if (!vehicle) {
        return NextResponse.json({ msg: "Vehicle not found" }, { status: 404 });
      }

      vehicle.status = newStatus;
      vehicle.reviewedBy = reviewerEmail;
      vehicle.reviewedAt = new Date();
      vehicle.rejectionReason = action === "REJECT" ? rejectionReason || "Documents or details unverified" : null;
      vehicle.updatedAt = new Date();

      return NextResponse.json({
        msg: `Vehicle ${action === "APPROVE" ? "approved" : "rejected"} successfully`,
        vehicle,
      });
    }
  } catch (error: any) {
    console.error("Super Admin action failed:", error);
    return NextResponse.json({ msg: error.message || "Failed to update status" }, { status: 500 });
  }
}
