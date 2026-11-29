"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import BookingProgress from "@/components/appointments/BookingProgress";
import {
  ArrowLeft,
  CreditCard,
  Video,
  User,
  Building,
  Clock,
  ShieldCheck,
  Loader2,
  Stethoscope,
  CalendarDays,
  Banknote,
  CheckCircle2,
  LogIn,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface ServiceDetails {
  id: string;
  name: string;
  price: number;
}

interface BookingData {
  hospitalId: string;
  serviceId: string;
  doctorId: string | null;
  slotId: string;
  startTime: string;
  endTime: string;
  date: string;
  doctorName?: string;
  hospitalName?: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const [bookingData, setBookingData] = useState<BookingData | null>(null);
  const [service, setService] = useState<ServiceDetails | null>(null);
  const [hospitalInfo, setHospitalInfo] = useState<{ name: string; city: string; address?: string } | null>(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [appointmentType, setAppointmentType] = useState<"IN_PERSON" | "VIDEO_CALL">("IN_PERSON");
  const [paymentMethod, setPaymentMethod] = useState<"PAY_AT_HOSPITAL" | "ONLINE">("PAY_AT_HOSPITAL");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const savedData = localStorage.getItem("pending_appointment");
    if (!savedData) {
      router.push("/appointments/hospitals");
      return;
    }
    const parsed = JSON.parse(savedData) as BookingData;
    setBookingData(parsed);

    // Fetch service details and hospital info
    Promise.all([
      fetch(`/api/hospitals/${parsed.hospitalId}/departments`).then((res) => (res.ok ? res.json() : [])),
      fetch(`/api/hospitals`).then((res) => (res.ok ? res.json() : [])),
    ])
      .then(([services, hospitals]: [ServiceDetails[], any[]]) => {
        const foundService = services.find((s) => s.id === parsed.serviceId);
        if (foundService) {
          setService(foundService);
          // Default to PAY_AT_HOSPITAL for in-person govt OPD, or ONLINE if preferred
          if (foundService.price === 0) {
            setPaymentMethod("PAY_AT_HOSPITAL");
          }
        }
        const foundHospital = hospitals.find((h) => h.id === parsed.hospitalId);
        if (foundHospital) {
          setHospitalInfo(foundHospital);
        }
      })
      .catch((err) => {
        console.error("Error loading checkout details:", err);
      })
      .finally(() => setLoadingPage(false));
  }, [router]);

  const handleBooking = async () => {
    if (!session?.user) {
      toast.error("Please sign in to complete your booking.");
      router.push(`/login?callbackUrl=${encodeURIComponent("/appointments/checkout")}`);
      return;
    }
    if (!bookingData || !service) return;

    try {
      setProcessing(true);
      const isFree = service.price === 0;
      const chosenPaymentMethod = isFree ? "PAY_AT_HOSPITAL" : paymentMethod;

      const res = await fetch("/api/appointments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: bookingData.hospitalId,
          serviceId: bookingData.serviceId,
          doctorId: bookingData.doctorId,
          timeSlotId: bookingData.slotId,
          startTime: bookingData.startTime,
          endTime: bookingData.endTime,
          type: appointmentType,
          notes,
          paymentMethod: chosenPaymentMethod,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to create appointment");

      const { appointment, razorpayOrder, razorpayKeyId, isPayAtCounter } = data;

      // 1. If paying at counter or free service, immediately redirect to confirmation
      if (isPayAtCounter || !razorpayOrder) {
        toast.success("Appointment booked successfully!");
        localStorage.removeItem("pending_appointment");
        router.push(`/appointments/confirmation/${appointment.id}`);
        return;
      }

      // 2. If online payment is selected and running in test/simulation mode
      if (razorpayKeyId === "rzp_test_simulation" || !(window as any).Razorpay) {
        toast.info("Completing booking with instant confirmation...");
        const verifyRes = await fetch("/api/payment/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            razorpay_order_id: razorpayOrder.id,
            razorpay_payment_id: `pay_sim_${Date.now()}`,
            razorpay_signature: "simulated_signature",
            appointmentId: appointment.id,
          }),
        });
        if (!verifyRes.ok) throw new Error("Payment verification failed");
        toast.success("Payment verified! Appointment confirmed.");
        localStorage.removeItem("pending_appointment");
        router.push(`/appointments/confirmation/${appointment.id}`);
        return;
      }

      // 3. Live Razorpay Modal
      const options = {
        key: razorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        name: "HealthCare+ Platform",
        description: `${service.name} Consultation`,
        order_id: razorpayOrder.id,
        handler: async (response: any) => {
          try {
            setProcessing(true);
            const verifyRes = await fetch("/api/payment/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                appointmentId: appointment.id,
              }),
            });
            if (!verifyRes.ok) throw new Error("Payment verification failed");
            toast.success("Payment verified! Appointment confirmed.");
            localStorage.removeItem("pending_appointment");
            router.push(`/appointments/confirmation/${appointment.id}`);
          } catch (err: any) {
            toast.error(err.message || "Payment verification failed");
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: () => setProcessing(false),
        },
        prefill: {
          name: session.user.name ?? "",
          email: session.user.email ?? "",
        },
        theme: { color: "#10b981" },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      toast.error(err.message || "Booking failed");
      setProcessing(false);
    }
  };

  if (loadingPage || !bookingData) {
    return (
      <div className="container mx-auto py-10 px-4 max-w-5xl">
        <Skeleton className="h-10 w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          <div className="lg:col-span-2 space-y-8">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-40 rounded-3xl" />
          </div>
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  const formattedDate = new Date(bookingData.date).toLocaleDateString("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const formattedTime = new Date(bookingData.startTime).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const priceInRupees = service ? service.price / 100 : 0;
  const isFree = priceInRupees === 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-teal-50/20 pb-20">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" />

      {/* Page Header */}
      <div className="bg-white border-b border-slate-200/80 shadow-sm">
        <div className="container mx-auto px-4 max-w-5xl py-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="-ml-2 mb-3 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-xl transition-all"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to Slots
          </Button>
          <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold mb-2 border border-emerald-200">
            <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Step 4 of 4 — Review & Confirm Booking
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
            Finalize <span className="text-emerald-600">Appointment</span>
          </h1>
          <p className="text-slate-500 text-base mt-1">
            Review your appointment summary and select your payment method.
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <BookingProgress currentStep={3} />

      {/* Main Content */}
      <div className="container mx-auto py-10 px-4 max-w-5xl">
        {/* Unauthenticated Alert */}
        {!session?.user && (
          <div className="mb-8 p-5 bg-amber-50 border-2 border-amber-200 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-amber-900">
              <AlertCircle className="h-6 w-6 text-amber-600 shrink-0" />
              <div>
                <p className="font-bold">You are not logged in</p>
                <p className="text-sm text-amber-700">Please sign in or create an account to secure your booking and receive your OPD ticket slip.</p>
              </div>
            </div>
            <Link href={`/login?callbackUrl=${encodeURIComponent("/appointments/checkout")}`}>
              <Button className="bg-amber-600 hover:bg-amber-700 text-white rounded-2xl font-bold whitespace-nowrap">
                <LogIn className="h-4 w-4 mr-2" />
                Sign In to Book
              </Button>
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
          {/* Left: Steps */}
          <div className="lg:col-span-2 space-y-8">
            {/* Step 1: Consultation Type */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <span className="h-9 w-9 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-black">1</span>
                Consultation Type
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(["IN_PERSON", "VIDEO_CALL"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setAppointmentType(type)}
                    className={`p-6 rounded-3xl border-2 transition-all text-left flex items-start gap-4 ${
                      appointmentType === type
                        ? "bg-emerald-50/60 border-emerald-500 shadow-md ring-4 ring-emerald-500/10"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`p-4 rounded-2xl transition-all ${
                        appointmentType === type ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {type === "IN_PERSON" ? <User className="h-6 w-6" /> : <Video className="h-6 w-6" />}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg leading-tight text-slate-900">
                        {type === "IN_PERSON" ? "In-Person OPD Visit" : "Online Video Consult"}
                      </h3>
                      <p className="text-sm text-slate-500 mt-1">
                        {type === "IN_PERSON"
                          ? "Visit the hospital for an on-site clinical consultation."
                          : "Connect online with the specialist via secure video call."}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Step 2: Payment Method */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <span className="h-9 w-9 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-black">2</span>
                Payment Preference
              </h2>

              {isFree ? (
                <div className="p-5 rounded-3xl border-2 border-emerald-300 bg-emerald-50/70 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">Free Government OPD Service</h4>
                    <p className="text-sm text-slate-600">This consultation has ₹0 fee. Your booking will be confirmed immediately without payment.</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("PAY_AT_HOSPITAL")}
                    className={`p-6 rounded-3xl border-2 transition-all text-left flex items-start gap-4 ${
                      paymentMethod === "PAY_AT_HOSPITAL"
                        ? "bg-emerald-50/60 border-emerald-500 shadow-md ring-4 ring-emerald-500/10"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`p-4 rounded-2xl transition-all ${
                        paymentMethod === "PAY_AT_HOSPITAL" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Banknote className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-lg leading-tight text-slate-900">Pay at Hospital Counter</h3>
                        <Badge className="bg-emerald-100 text-emerald-700 text-[10px] border-emerald-200">Recommended</Badge>
                      </div>
                      <p className="text-sm text-slate-500 mt-1">
                        Pay in cash or UPI at the OPD registration counter on your visit.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("ONLINE")}
                    className={`p-6 rounded-3xl border-2 transition-all text-left flex items-start gap-4 ${
                      paymentMethod === "ONLINE"
                        ? "bg-emerald-50/60 border-emerald-500 shadow-md ring-4 ring-emerald-500/10"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`p-4 rounded-2xl transition-all ${
                        paymentMethod === "ONLINE" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <CreditCard className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg leading-tight text-slate-900">Pay Online Now</h3>
                      <p className="text-sm text-slate-500 mt-1">
                        Instant payment via UPI, Credit/Debit Cards, or NetBanking.
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </section>

            {/* Step 3: Medical Notes */}
            <section className="space-y-4">
              <h2 className="text-2xl font-bold flex items-center gap-3">
                <span className="h-9 w-9 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-black">3</span>
                Patient Symptoms / Notes <span className="text-sm text-slate-400 font-normal">(optional)</span>
              </h2>
              <Textarea
                placeholder="Briefly describe symptoms, preexisting conditions, or reasons for visit..."
                className="min-h-[120px] rounded-3xl p-5 border-2 border-slate-200 focus:border-emerald-500 transition-all resize-none text-base bg-white"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </section>
          </div>

          {/* Right: Order Summary */}
          <div>
            <Card className="border-none shadow-xl rounded-[2.5rem] overflow-hidden sticky top-10 bg-white">
              <CardHeader className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-8 py-7">
                <CardTitle className="text-2xl font-bold flex items-center justify-between">
                  Booking Summary
                  <Badge className="bg-white/20 text-white border-none rounded-full px-3 py-1 text-xs font-black">
                    {isFree ? "Free OPD" : "Standard"}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-8 py-7 space-y-6">
                <div className="space-y-4">
                  {/* Hospital */}
                  {hospitalInfo && (
                    <div className="flex gap-4 items-center">
                      <div className="p-2.5 bg-emerald-50 rounded-xl shrink-0 text-emerald-600">
                        <Building className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest block">Hospital</span>
                        <p className="font-bold text-sm text-slate-900 truncate">{hospitalInfo.name}</p>
                        <p className="text-xs text-slate-500">{hospitalInfo.city}</p>
                      </div>
                    </div>
                  )}

                  {/* Department */}
                  <div className="flex gap-4 items-center">
                    <div className="p-2.5 bg-emerald-50 rounded-xl shrink-0 text-emerald-600">
                      <Stethoscope className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest block">Department / Service</span>
                      <p className="font-bold text-sm text-slate-900 truncate">{service?.name ?? "—"}</p>
                    </div>
                  </div>

                  {/* Date & Time */}
                  <div className="flex gap-4 items-center">
                    <div className="p-2.5 bg-emerald-50 rounded-xl shrink-0 text-emerald-600">
                      <CalendarDays className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest block">Schedule</span>
                      <p className="font-bold text-sm text-slate-900">{formattedDate}</p>
                      <p className="text-xs text-emerald-700 font-semibold">{formattedTime}</p>
                    </div>
                  </div>

                  {/* Type */}
                  <div className="flex gap-4 items-center">
                    <div className="p-2.5 bg-emerald-50 rounded-xl shrink-0 text-emerald-600">
                      {appointmentType === "IN_PERSON" ? (
                        <User className="h-5 w-5" />
                      ) : (
                        <Video className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest block">Mode</span>
                      <p className="font-bold text-sm text-slate-900">
                        {appointmentType === "IN_PERSON" ? "In-Person Hospital OPD" : "Video Tele-Consultation"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-slate-200" />

                {/* Amount */}
                <div className="flex justify-between items-end">
                  <div>
                    <p className="text-sm text-slate-500 font-medium">Total Registration Fee</p>
                    <p className="text-4xl font-black text-slate-900 tracking-tight">
                      {isFree ? "₹0 (Free)" : `₹${priceInRupees.toFixed(0)}`}
                    </p>
                  </div>
                  <Badge variant="outline" className="border-emerald-200 text-emerald-700 bg-emerald-50 rounded-lg px-3 py-1 font-bold">
                    {paymentMethod === "PAY_AT_HOSPITAL" || isFree ? "Pay at OPD" : "Online"}
                  </Badge>
                </div>

                <div className="flex items-start gap-2 p-3.5 bg-emerald-50 text-emerald-800 rounded-2xl text-xs font-medium border border-emerald-100">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  Official Uttarakhand e-Health booking. Instant digital token & SMS/Email receipt generated upon confirmation.
                </div>
              </CardContent>
              <CardFooter className="px-8 pb-8 pt-0">
                <Button
                  onClick={handleBooking}
                  disabled={processing || !service}
                  className="w-full h-16 rounded-2xl text-lg font-bold shadow-xl shadow-emerald-200 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin mr-3" />
                      Confirming Appointment...
                    </>
                  ) : isFree ? (
                    <>
                      <CheckCircle2 className="h-6 w-6 mr-2" />
                      Confirm Free OPD Booking
                    </>
                  ) : paymentMethod === "PAY_AT_HOSPITAL" ? (
                    <>
                      <Banknote className="h-6 w-6 mr-2" />
                      Book & Pay ₹{priceInRupees.toFixed(0)} at Counter
                    </>
                  ) : (
                    <>
                      <CreditCard className="h-6 w-6 mr-2" />
                      Pay Online ₹{priceInRupees.toFixed(0)}
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
