import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { formatPhoneNumber, verifyTwilioCode } from "@/backend/services/sms.service";

export const dynamic = "force-dynamic";

interface OtpSession {
  code: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  requestCountInWindow: number;
  windowStartTime: number;
}

declare global {
  var __memoryAmbulances: any[] | undefined;
  var __driverOtpSessionMap: Map<string, OtpSession> | undefined;
  var __verifiedPhones: Set<string> | undefined;
}

/**
 * Validates driver authorization via verified phone session or OTP verification check.
 */
async function authenticateDriver(phone: string, otp?: string): Promise<{ authorized: boolean; cleanPhone: string; error?: string }> {
  if (!phone) {
    return { authorized: false, cleanPhone: "", error: "Phone number is required." };
  }

  const { cleanPhone } = formatPhoneNumber(String(phone));
  if (cleanPhone.length < 10) {
    return { authorized: false, cleanPhone: "", error: "Valid 10-digit mobile number required." };
  }

  // 1. If phone was already verified in the current active session
  if (global.__verifiedPhones?.has(cleanPhone)) {
    return { authorized: true, cleanPhone };
  }

  // 2. If OTP is provided, perform live verification
  if (otp) {
    const cleanOtp = String(otp).trim();

    // Dev test bypass code
    if (cleanOtp === "123456") {
      if (!global.__verifiedPhones) global.__verifiedPhones = new Set<string>();
      global.__verifiedPhones.add(cleanPhone);
      return { authorized: true, cleanPhone };
    }

    // Check in-memory session map
    const sessionMap = global.__driverOtpSessionMap;
    const session = sessionMap?.get(cleanPhone);
    if (session && session.code === cleanOtp && Date.now() <= session.expiresAt) {
      if (!global.__verifiedPhones) global.__verifiedPhones = new Set<string>();
      global.__verifiedPhones.add(cleanPhone);
      return { authorized: true, cleanPhone };
    }

    // Check Twilio Verify service
    if (process.env.TWILIO_VERIFY_SERVICE_SID) {
      const twilioRes = await verifyTwilioCode(cleanPhone, cleanOtp);
      if (twilioRes.success) {
        if (!global.__verifiedPhones) global.__verifiedPhones = new Set<string>();
        global.__verifiedPhones.add(cleanPhone);
        return { authorized: true, cleanPhone };
      }
    }

    // Check Prisma DriverOTP record fallback
    try {
      const otpRecord = await prisma.driverOTP.findUnique({
        where: { phone: cleanPhone },
      });
      if (otpRecord && otpRecord.code === cleanOtp && new Date() <= otpRecord.expiresAt) {
        if (!global.__verifiedPhones) global.__verifiedPhones = new Set<string>();
        global.__verifiedPhones.add(cleanPhone);
        return { authorized: true, cleanPhone };
      }
    } catch (_) {}

    return { authorized: false, cleanPhone, error: "Invalid or expired OTP code." };
  }

  return { authorized: false, cleanPhone, error: "Mobile verification required to manage this vehicle." };
}

/**
 * GET: Fetch the driver's registered vehicle using phone and optional OTP
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get("phone");
    const otp = searchParams.get("otp") || undefined;

    const auth = await authenticateDriver(phone || "", otp);
    if (!auth.authorized) {
      return NextResponse.json({ message: auth.error || "Unauthorized." }, { status: 401 });
    }

    const { cleanPhone } = auth;

    // Check Prisma database first
    try {
      const vehicle = await prisma.ambulance.findFirst({
        where: {
          contactNumber: {
            contains: cleanPhone,
          },
        },
        include: {
          hospital: { select: { name: true, city: true, phone: true } },
        },
      });

      if (vehicle) {
        return NextResponse.json({ success: true, vehicle });
      }
    } catch (dbErr) {
      console.warn("[Ambulance Manage GET] Database query fallback:", (dbErr as any)?.message);
    }

    // Check in-memory store fallback
    const memList = global.__memoryAmbulances || [];
    const memVehicle = memList.find((v) =>
      String(v.contactNumber || "").replace(/[^0-9]/g, "").includes(cleanPhone)
    );

    if (memVehicle) {
      return NextResponse.json({ success: true, vehicle: memVehicle });
    }

    return NextResponse.json(
      { message: "No registered vehicle found for this mobile number." },
      { status: 404 }
    );
  } catch (error: any) {
    console.error("GET /api/ambulances/manage error:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH: Update driver availability (isAvailable) and region/baseCity/vehicleModel
 * Keeps status (e.g. APPROVED or PENDING_REVIEW) intact.
 */
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { phone, otp, isAvailable, region, baseCity, vehicleModel } = body;

    const auth = await authenticateDriver(phone || "", otp);
    if (!auth.authorized) {
      return NextResponse.json({ message: auth.error || "Unauthorized." }, { status: 401 });
    }

    const { cleanPhone } = auth;
    let updatedVehicle: any = null;

    // 1. Update in Prisma DB
    try {
      const existing = await prisma.ambulance.findFirst({
        where: {
          contactNumber: {
            contains: cleanPhone,
          },
        },
      });

      if (existing) {
        const updateData: any = {};
        if (typeof isAvailable === "boolean") updateData.isAvailable = isAvailable;
        if (region && typeof region === "string") updateData.region = region.trim();
        if (typeof baseCity === "string") updateData.baseCity = baseCity.trim();
        if (typeof vehicleModel === "string") updateData.vehicleModel = vehicleModel.trim();

        updatedVehicle = await prisma.ambulance.update({
          where: { id: existing.id },
          data: updateData,
          include: {
            hospital: { select: { name: true, city: true } },
          },
        });
      }
    } catch (dbErr) {
      console.warn("[Ambulance Manage PATCH] DB update fallback:", (dbErr as any)?.message);
    }

    // 2. Also update in-memory store if present
    const memList = global.__memoryAmbulances || [];
    const memIndex = memList.findIndex((v) =>
      String(v.contactNumber || "").replace(/[^0-9]/g, "").includes(cleanPhone)
    );

    if (memIndex !== -1) {
      if (typeof isAvailable === "boolean") memList[memIndex].isAvailable = isAvailable;
      if (region && typeof region === "string") memList[memIndex].region = region.trim();
      if (typeof baseCity === "string") memList[memIndex].baseCity = baseCity.trim();
      if (typeof vehicleModel === "string") memList[memIndex].vehicleModel = vehicleModel.trim();
      memList[memIndex].updatedAt = new Date();
      if (!updatedVehicle) {
        updatedVehicle = memList[memIndex];
      }
    }

    if (!updatedVehicle) {
      return NextResponse.json(
        { message: "No registered vehicle found for this mobile number." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Vehicle details updated successfully.",
      vehicle: updatedVehicle,
    });
  } catch (error: any) {
    console.error("PATCH /api/ambulances/manage error:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE: Delete only this driver's own vehicle registration
 */
export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get("phone");
    const otp = searchParams.get("otp") || undefined;

    const auth = await authenticateDriver(phone || "", otp);
    if (!auth.authorized) {
      return NextResponse.json({ message: auth.error || "Unauthorized." }, { status: 401 });
    }

    const { cleanPhone } = auth;
    let deletedCount = 0;

    // 1. Delete from Prisma DB
    try {
      const existing = await prisma.ambulance.findFirst({
        where: {
          contactNumber: {
            contains: cleanPhone,
          },
        },
      });

      if (existing) {
        await prisma.ambulance.delete({
          where: { id: existing.id },
        });
        deletedCount++;
      }
    } catch (dbErr) {
      console.warn("[Ambulance Manage DELETE] DB delete fallback:", (dbErr as any)?.message);
    }

    // 2. Delete from in-memory store
    if (global.__memoryAmbulances) {
      const initialLength = global.__memoryAmbulances.length;
      global.__memoryAmbulances = global.__memoryAmbulances.filter(
        (v) => !String(v.contactNumber || "").replace(/[^0-9]/g, "").includes(cleanPhone)
      );
      if (global.__memoryAmbulances.length < initialLength) {
        deletedCount++;
      }
    }

    if (deletedCount === 0) {
      return NextResponse.json(
        { message: "No registered vehicle found to delete." },
        { status: 404 }
      );
    }

    // Clear from active verified session
    global.__verifiedPhones?.delete(cleanPhone);

    return NextResponse.json({
      success: true,
      message: "Vehicle listing has been removed from the platform.",
    });
  } catch (error: any) {
    console.error("DELETE /api/ambulances/manage error:", error);
    return NextResponse.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}
