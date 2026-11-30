// app/api/super-admin/ambulances/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

// 📦 GET — Fetch ambulances (pending or all)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter"); // "pending", "all", "approved"

    const whereClause: any = {};
    if (filter === "approved") {
      whereClause.status = "APPROVED";
    } else if (filter === "rejected") {
      whereClause.status = "REJECTED";
    } else if (filter !== "all") {
      whereClause.status = "PENDING_REVIEW";
    }

    const ambulances = await prisma.ambulance.findMany({
      where: whereClause,
      include: {
        hospital: { select: { id: true, name: true, city: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(ambulances);
  } catch (error) {
    console.error("🚨 Error fetching ambulances:", error);
    return NextResponse.json(
      { message: "Failed to fetch ambulances", error: (error as any).message },
      { status: 500 }
    );
  }
}

// 🟢 POST — Approve or Reject ambulance with audit fields & rejection reason
export async function POST(req: Request) {
  try {
    const { ambulanceId, action, rejectionReason } = await req.json();

    if (!ambulanceId || !action) {
      return NextResponse.json({ msg: "Missing ambulanceId or action" }, { status: 400 });
    }

    const isApprove = action === "APPROVE";
    const newStatus = isApprove
      ? "APPROVED"
      : action === "REJECT"
      ? "REJECTED"
      : "PENDING_REVIEW";

    const updated = await prisma.ambulance.update({
      where: { id: ambulanceId },
      data: {
        status: newStatus,
        isVerified: isApprove,
        verifiedAt: isApprove ? new Date() : null,
        rejectionReason: !isApprove ? rejectionReason || "Verification failed" : null,
      },
    });

    return NextResponse.json({
      msg: `Ambulance ${action.toLowerCase()}d successfully`,
      ambulance: updated,
    });
  } catch (error: any) {
    console.error("Error updating ambulance status:", error);
    return NextResponse.json({ msg: error.message || "Failed to update status" }, { status: 500 });
  }
}
