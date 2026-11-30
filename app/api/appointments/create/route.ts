import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getRazorpayClient, isRazorpayConfigured } from "@/backend/services/payment.service";
import { sendBookingConfirmation } from "@/lib/mail";

export async function POST(request: Request) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Please log in to book an appointment" }, { status: 401 });
  }
  const patientId = session.user.id;

  try {
    const body = await request.json();
    const {
      hospitalId,
      doctorId,
      serviceId,
      timeSlotId,
      startTime,
      endTime,
      type = "IN_PERSON",
      notes,
      paymentMethod = "ONLINE",
    } = body;

    if (!hospitalId || !serviceId || !startTime || !endTime) {
      return NextResponse.json({ message: "Missing required booking details." }, { status: 400 });
    }

    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      include: { hospital: true },
    });

    if (!service) {
      return NextResponse.json({ message: "Service not found" }, { status: 404 });
    }

    const isFree = service.price === 0;
    const isPayAtCounter = paymentMethod === "PAY_AT_HOSPITAL" || isFree;

    // Handle Razorpay Order only if online payment is selected and service is not free
    let razorpayOrder: any = null;
    let razorpayKeyId: string = "";

    if (!isPayAtCounter) {
      if (isRazorpayConfigured()) {
        const razorpay = getRazorpayClient();
        razorpayOrder = await razorpay!.orders.create({
          amount: service.price, // In paise
          currency: "INR",
          receipt: `apt_${Date.now()}`,
        });
        razorpayKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "";
      } else {
        // Fallback simulated order for development/testing without API keys
        razorpayOrder = {
          id: `order_sim_${Date.now()}`,
          amount: service.price,
          currency: "INR",
        };
        razorpayKeyId = "rzp_test_simulation";
      }
    }

    // Sanitize doctorId
    const finalDoctorId = (doctorId === 'video-doc' || doctorId === 'general' || !doctorId) ? null : doctorId;

    // Create appointment and mark slot in a transaction
    const newAppointment = await prisma.$transaction(async (tx) => {
      if (timeSlotId) {
        const slot = await tx.timeSlot.findUnique({ where: { id: timeSlotId } });
        if (slot) {
          if (slot.isBooked) {
            throw new Error("This time slot is no longer available. Please select another slot.");
          }
          await tx.timeSlot.update({
            where: { id: timeSlotId },
            data: { isBooked: true },
          });
        } else {
          // If a slot ID was selected that hasn't been saved yet, create and book it
          await tx.timeSlot.create({
            data: {
              hospitalId,
              doctorId: finalDoctorId,
              startTime: new Date(startTime),
              endTime: new Date(endTime),
              isBooked: true,
            },
          });
        }
      }

      const initialStatus = isPayAtCounter ? "CONFIRMED" : "PENDING";
      const initialPaymentStatus = isFree 
        ? "FREE_GOVT_OPD" 
        : isPayAtCounter 
          ? "PAY_AT_COUNTER" 
          : "PENDING";

      const created = await tx.appointment.create({
        data: {
          patientId,
          hospitalId,
          doctorId: finalDoctorId,
          serviceId,
          startTime: new Date(startTime),
          endTime: new Date(endTime),
          type,
          notes: notes || "",
          paymentStatus: initialPaymentStatus,
          status: initialStatus,
          razorpayOrderId: razorpayOrder?.id || null,
        },
        include: {
          hospital: { select: { name: true, city: true, address: true } },
          doctor: { select: { name: true, specialty: true } },
          service: { select: { name: true, price: true } },
          patient: { select: { name: true, email: true } },
        },
      });

      // If video call, populate room videoLink
      if (type === "VIDEO_CALL") {
        const videoLink = `/consultation?roomID=${created.id}`;
        return await tx.appointment.update({
          where: { id: created.id },
          data: { videoLink },
          include: {
            hospital: { select: { name: true, city: true, address: true } },
            doctor: { select: { name: true, specialty: true } },
            service: { select: { name: true, price: true } },
            patient: { select: { name: true, email: true } },
          },
        });
      }

      return created;
    });

    // Send confirmation email asynchronously if confirmed
    if (newAppointment.status === "CONFIRMED") {
      sendBookingConfirmation(newAppointment).catch((err) => {
        console.error("Failed to send booking confirmation email:", err);
      });
    }

    return NextResponse.json({
      appointment: newAppointment,
      razorpayOrder,
      razorpayKeyId,
      isPayAtCounter,
    }, { status: 201 });

  } catch (error: any) {
    console.error("Error creating appointment:", error);
    return NextResponse.json({ message: error.message || "Internal server error" }, { status: 500 });
  }
}

