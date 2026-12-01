import { NextResponse } from "next/server";
import { getServerSession, type NextAuthOptions } from "next-auth";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions as NextAuthOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) {
      return NextResponse.json({ prescriptions: [], authenticated: false });
    }

    const prescriptions = await prisma.prescription.findMany({
      where: { patientId: userId },
      include: {
        doctor: { select: { name: true, specialty: true } },
        appointment: {
          select: {
            id: true,
            startTime: true,
            hospital: { select: { id: true, name: true, city: true } },
            service: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    });

    return NextResponse.json({ prescriptions, authenticated: true });
  } catch (error) {
    console.error("GET /api/prescriptions error:", error);
    return NextResponse.json(
      { message: "Failed to fetch prescriptions", prescriptions: [] },
      { status: 500 }
    );
  }
}
