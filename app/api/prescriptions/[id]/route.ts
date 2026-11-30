import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!id) {
      return NextResponse.json({ message: "Prescription ID or Appointment ID is required" }, { status: 400 });
    }

    // Lookup either by prescription id OR appointmentId
    const prescription = await prisma.prescription.findFirst({
      where: {
        OR: [{ id: id }, { appointmentId: id }],
      },
      include: {
        patient: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        doctor: {
          include: {
            user: {
              select: {
                medicalCouncilNumber: true,
                department: true,
              },
            },
          },
        },
        appointment: {
          include: {
            hospital: true,
            service: true,
          },
        },
      },
    });

    if (!prescription) {
      return NextResponse.json({ message: "Digital Prescription not found" }, { status: 404 });
    }

    return NextResponse.json(prescription, { status: 200 });
  } catch (error: any) {
    console.error("GET /api/prescriptions/[id] error:", error);
    return NextResponse.json(
      { message: error.message || "Failed to fetch prescription" },
      { status: 500 }
    );
  }
}
