import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { createRoomToken, getLiveKitConfig, isVideoDemoMode } from "@/backend/services/livekit.service";

export const dynamic = "force-dynamic";

// The call can be joined from this many minutes before the slot starts…
const JOIN_EARLY_MINUTES = 15;
// …until this many minutes after the slot ends.
const JOIN_LATE_MINUTES = 30;

/**
 * GET /api/consultation/[appointmentId]/token
 *
 * Issues a LiveKit token for the video room of one appointment.
 * Only the appointment's patient and its assigned doctor can get a token,
 * and only for a paid, confirmed VIDEO_CALL inside the join window.
 *
 * Demo mode (VIDEO_DEMO_MODE=true, never in production):
 *   GET /api/consultation/demo/token?name=Asha&role=PATIENT
 *   skips login and the database so the call can be tried without them.
 */
export async function GET(
  request: Request,
  { params }: { params: { appointmentId: string } }
) {
  const livekit = getLiveKitConfig();
  if (!livekit) {
    return NextResponse.json(
      { code: "NOT_CONFIGURED", message: "Video calling is not configured on the server (LIVEKIT_URL / LIVEKIT_API_KEY / LIVEKIT_API_SECRET)." },
      { status: 503 }
    );
  }

  if (params.appointmentId === "demo") {
    return demoToken(request, livekit.url);
  }

  const session: any = await getServerSession(authOptions as any);
  if (!session?.user?.id) {
    return NextResponse.json({ code: "UNAUTHENTICATED", message: "Please log in to join the consultation." }, { status: 401 });
  }

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: params.appointmentId },
      include: {
        patient: { select: { id: true, name: true, email: true } },
        doctor: { select: { id: true, name: true, specialty: true, userId: true } },
        hospital: { select: { name: true } },
        service: { select: { name: true } },
      },
    });

    if (!appointment) {
      return NextResponse.json({ code: "NOT_FOUND", message: "Appointment not found." }, { status: 404 });
    }

    const userId: string = session.user.id;
    const isPatient = appointment.patientId === userId;
    const isDoctor = !!appointment.doctor?.userId && appointment.doctor.userId === userId;

    if (!isPatient && !isDoctor) {
      return NextResponse.json({ code: "FORBIDDEN", message: "You are not part of this consultation." }, { status: 403 });
    }

    if (appointment.type !== "VIDEO_CALL") {
      return NextResponse.json({ code: "NOT_VIDEO", message: "This appointment is an in-person visit, not a video consultation." }, { status: 400 });
    }
    if (!appointment.doctor) {
      return NextResponse.json({ code: "NO_DOCTOR", message: "No doctor is assigned to this consultation yet. Please contact the hospital." }, { status: 409 });
    }
    if (appointment.paymentStatus !== "PAID") {
      return NextResponse.json({ code: "UNPAID", message: "Payment for this consultation is not complete." }, { status: 402 });
    }
    if (appointment.status === "CANCELED") {
      return NextResponse.json({ code: "CANCELED", message: "This consultation was cancelled." }, { status: 410 });
    }
    if (appointment.status === "COMPLETED") {
      return NextResponse.json({ code: "COMPLETED", message: "This consultation has already been completed." }, { status: 410 });
    }

    const now = Date.now();
    const opensAt = new Date(appointment.startTime).getTime() - JOIN_EARLY_MINUTES * 60_000;
    const closesAt = new Date(appointment.endTime).getTime() + JOIN_LATE_MINUTES * 60_000;

    const details = {
      id: appointment.id,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      hospitalName: appointment.hospital.name,
      serviceName: appointment.service.name,
      doctorName: appointment.doctor.name,
      doctorSpecialty: appointment.doctor.specialty,
      patientName: appointment.patient.name || "Patient",
      opensAt: new Date(opensAt).toISOString(),
      closesAt: new Date(closesAt).toISOString(),
    };

    if (now < opensAt) {
      return NextResponse.json(
        { code: "TOO_EARLY", message: "The consultation room is not open yet.", appointment: details },
        { status: 425 }
      );
    }
    if (now > closesAt) {
      return NextResponse.json(
        { code: "EXPIRED", message: "The time for this consultation has passed.", appointment: details },
        { status: 410 }
      );
    }

    // Token lasts until the room closes (minimum 5 minutes).
    const effectiveSeconds = Math.max(300, Math.floor((closesAt - now) / 1000));
    const roomId = appointment.id;
    const userName = isDoctor
      ? appointment.doctor.name
      : appointment.patient.name || appointment.patient.email;
    const role = isDoctor ? "DOCTOR" : "PATIENT";

    const token = await createRoomToken({
      identity: userId,
      name: userName,
      roomName: roomId,
      ttlSeconds: effectiveSeconds,
      metadata: { role },
    });

    return NextResponse.json({
      serverUrl: livekit.url,
      token,
      roomId,
      userId,
      userName,
      role,
      appointment: details,
    });
  } catch (error) {
    console.error("Error issuing consultation token:", error);
    return NextResponse.json({ code: "SERVER_ERROR", message: "Could not start the consultation. Please try again." }, { status: 500 });
  }
}

async function demoToken(request: Request, serverUrl: string) {
  if (!isVideoDemoMode()) {
    return NextResponse.json({ code: "NOT_FOUND", message: "Appointment not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const role = searchParams.get("role") === "DOCTOR" ? "DOCTOR" : "PATIENT";
  const rawName = (searchParams.get("name") || "").trim().slice(0, 40);
  const userName = rawName || (role === "DOCTOR" ? "Demo Doctor" : "Demo Patient");
  const userId = `demo-${role.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`;
  const roomId = "demo-consultation";

  const now = Date.now();
  const token = await createRoomToken({
    identity: userId,
    name: userName,
    roomName: roomId,
    ttlSeconds: 2 * 60 * 60,
    metadata: { role, demo: true },
  });

  return NextResponse.json({
    serverUrl,
    token,
    roomId,
    userId,
    userName,
    role,
    appointment: {
      id: "demo",
      startTime: new Date(now).toISOString(),
      endTime: new Date(now + 30 * 60_000).toISOString(),
      hospitalName: "Demo Hospital",
      serviceName: "Demo Video Consultation",
      doctorName: role === "DOCTOR" ? userName : "Demo Doctor",
      doctorSpecialty: "General Medicine",
      patientName: role === "PATIENT" ? userName : "Demo Patient",
      opensAt: new Date(now).toISOString(),
      closesAt: new Date(now + 2 * 60 * 60_000).toISOString(),
    },
  });
}
