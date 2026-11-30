// app/api/super-admin/ambulances/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

// 📦 GET — Fetch ambulances (pending or all) or single document on demand
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const docId = searchParams.get("docId");
    const docType = searchParams.get("docType"); // "dl", "rc", "photo"

    // ⚡ On-demand document preview fetch (avoids sending 10MB in list API)
    if (docId && docType) {
      const amb = await prisma.ambulance.findUnique({
        where: { id: docId },
        select: {
          drivingLicenseUrl: docType === "dl",
          rcDocumentUrl: docType === "rc",
          vehiclePhotoUrl: docType === "photo",
          driverName: true,
          licensePlate: true,
        },
      });
      if (!amb) return NextResponse.json({ message: "Document not found" }, { status: 404 });
      const url =
        docType === "dl"
          ? amb.drivingLicenseUrl
          : docType === "rc"
          ? amb.rcDocumentUrl
          : amb.vehiclePhotoUrl;
      return NextResponse.json({ url, driverName: amb.driverName, licensePlate: amb.licensePlate });
    }

    const filter = searchParams.get("filter"); // "pending", "all", "approved"

    const whereClause: any = {};
    if (filter === "approved") {
      whereClause.status = "APPROVED";
    } else if (filter === "rejected") {
      whereClause.status = "REJECTED";
    } else if (filter !== "all") {
      whereClause.status = "PENDING_REVIEW";
    }

    // ⚡ Lean list query (excludes megabyte document strings from list response)
    const ambulances = await prisma.ambulance.findMany({
      where: whereClause,
      select: {
        id: true,
        driverName: true,
        licensePlate: true,
        contactNumber: true,
        region: true,
        type: true,
        vehicleModel: true,
        equipment: true,
        drivingLicenseNumber: true,
        isVerified: true,
        verifiedAt: true,
        status: true,
        rejectionReason: true,
        createdAt: true,
        updatedAt: true,
        hospital: { select: { id: true, name: true, city: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Fast document presence check without transferring payload
    const docMeta = (await prisma.ambulance.aggregateRaw({
      pipeline: [
        {
          $project: {
            id: { $toString: "$_id" },
            hasDL: { $gt: [{ $strLenCP: { $ifNull: ["$drivingLicenseUrl", ""] } }, 0] },
            hasRC: { $gt: [{ $strLenCP: { $ifNull: ["$rcDocumentUrl", ""] } }, 0] },
            hasPhoto: { $gt: [{ $strLenCP: { $ifNull: ["$vehiclePhotoUrl", ""] } }, 0] },
          },
        },
      ],
    })) as unknown as any[];

    const docMap = new Map<string, any>();
    if (Array.isArray(docMeta)) {
      for (const m of docMeta) {
        if (m.id) docMap.set(m.id, m);
      }
    }

    const payload = ambulances.map((a) => {
      const meta = docMap.get(a.id) || {};
      return {
        ...a,
        hasDrivingLicense: !!meta.hasDL,
        hasRcDocument: !!meta.hasRC,
        hasVehiclePhoto: !!meta.hasPhoto,
      };
    });

    return NextResponse.json(payload);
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
