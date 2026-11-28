// import { NextRequest, NextResponse } from "next/server";
// import Razorpay from "razorpay";

// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID!,
//   key_secret: process.env.RAZORPAY_KEY_SECRET!,
// });

// export async function POST(request: NextRequest) {
//     try{
//         const order = await razorpay.orders.create({
//             amount: 100*100,
//             currency: "INR",
//             receipt: "reciept_" + Math.random().toString(36).substring(7),
//         })
//         return NextResponse.json({orderId: order.id},{status: 200})
//     }catch(error){
//         console.error("Error creating order:", error);
//         return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
//     }
// }

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getRazorpayClient } from "@/backend/services/payment.service";

export async function POST(request: Request) {

  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }
  const patientId = session.user.id;

  const body = await request.json();

  const {
    hospitalId,
    doctorId,
    serviceId,
    timeSlotId,
    startTime,
    endTime,
    type,
    notes,
  } = body;

  try {
    const service = await prisma.service.findUnique({ where: { id: serviceId } });

    if (!service) {
      return NextResponse.json({ message: "Service not found" }, { status: 404 });
    }

    // 4. Handle Slot / Time logic
    let videoSlot: { doctorId: string; startTime: Date; endTime: Date } | null = null;
    if (type === "VIDEO_CALL") {
      if (!timeSlotId) {
        return NextResponse.json({ message: "Time slot is required for video calls" }, { status: 400 });
      }
      const timeSlot = await prisma.timeSlot.findUnique({ where: { id: timeSlotId } });
      if (!timeSlot) {
        return NextResponse.json({ message: "Time slot not found" }, { status: 404 });
      }
      if (timeSlot.isBooked) {
        return NextResponse.json({ message: "This time slot is already booked" }, { status: 409 });
      }
      if (timeSlot.hospitalId !== hospitalId) {
        return NextResponse.json({ message: "Time slot not found" }, { status: 404 });
      }
      // Video consultations need a doctor who will join the call.
      if (!timeSlot.doctorId) {
        return NextResponse.json(
          { message: "Video consultations need a slot assigned to a doctor. Please pick a doctor's slot." },
          { status: 400 }
        );
      }
      videoSlot = { doctorId: timeSlot.doctorId, startTime: timeSlot.startTime, endTime: timeSlot.endTime };
    }

    const options = {
      amount: service.price,
      currency: "INR",
      receipt: `receipt_appointment_${Date.now()}`,
    };

    const razorpay = getRazorpayClient();
    const razorpayOrder = await razorpay.orders.create(options);

    if (!razorpayOrder) {
      throw new Error("Failed to create Razorpay order");
    }

    // Sanitize doctorId
    const finalDoctorId = videoSlot
      ? videoSlot.doctorId
      : (doctorId === 'video-doc' || doctorId === 'general' || !doctorId) ? null : doctorId;

    const [newAppointment] = await prisma.$transaction([
      prisma.appointment.create({
        data: {
          patientId,
          hospitalId,
          doctorId: finalDoctorId,
          serviceId,
          startTime: videoSlot ? videoSlot.startTime : new Date(startTime),
          endTime: videoSlot ? videoSlot.endTime : new Date(endTime),
          type,
          notes,
          paymentStatus: "PENDING",
          status: "PENDING",
          razorpayOrderId: razorpayOrder.id,
        },
      }),
      ...(type === "VIDEO_CALL" ? [
        prisma.timeSlot.update({
          where: { id: timeSlotId },
          data: { isBooked: true },
        })
      ] : []),
    ]);

    return NextResponse.json({
      message: "Order created",
      appointment: newAppointment,
      razorpayOrder,
    }, { status: 201 });

  } catch (error) {
    console.error("Error creating appointment:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
