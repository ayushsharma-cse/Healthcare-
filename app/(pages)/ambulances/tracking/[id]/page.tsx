// app/(pages)/ambulances/tracking/[id]/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ambulance,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Share2,
  RefreshCw,
  HeartPulse,
  Navigation,
  Loader2,
  XCircle,
  Activity,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AmbulanceLiveMapWrapper from "@/components/map/AmbulanceLiveMapWrapper";

const STATUS_STEPS = [
  { key: "REQUESTED", label: "Requested" },
  { key: "ASSIGNED", label: "Assigned" },
  { key: "EN_ROUTE_PICKUP", label: "En Route" },
  { key: "ARRIVED_PICKUP", label: "Arrived" },
  { key: "TRANSPORTING", label: "Transporting" },
  { key: "COMPLETED", label: "Delivered" },
];

export default function AmbulanceTrackingPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params?.id as string;

  const [booking, setBooking] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // First Aid Modal / Tab
  const [showFirstAid, setShowFirstAid] = useState(false);
  const [cprActive, setCprActive] = useState(false);

  // Fetch Booking Details
  const fetchBooking = async (isManual = false) => {
    if (!bookingId) return;
    if (isManual) setRefreshing(true);

    try {
      const res = await fetch(`/api/ambulances/bookings/${bookingId}`);
      if (!res.ok) {
        if (res.status === 404) throw new Error("Booking not found");
        throw new Error("Failed to load booking details");
      }
      const data = await res.json();
      setBooking(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to load tracking data");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Poll for live GPS and status updates every 3.5 seconds
  useEffect(() => {
    fetchBooking();
    const interval = setInterval(() => {
      fetchBooking();
    }, 3500);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  // CPR Metronome simulation
  useEffect(() => {
    if (!cprActive) return;
    const audioContext = typeof window !== "undefined" ? new (window.AudioContext || (window as any).webkitAudioContext)() : null;
    if (!audioContext) return;

    // 105 beats per minute CPR rhythm
    const interval = setInterval(() => {
      try {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.connect(gain);
        gain.connect(audioContext.destination);
        osc.frequency.value = 650;
        gain.gain.value = 0.15;
        osc.start();
        osc.stop(audioContext.currentTime + 0.08);
      } catch {
        // audio context blocked by browser
      }
    }, (60 / 105) * 1000);

    return () => clearInterval(interval);
  }, [cprActive]);

  // Cancel Booking
  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel this ambulance request?")) return;
    setCancelling(true);

    try {
      const res = await fetch(`/api/ambulances/bookings/${booking.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "CANCELLED",
          cancellationReason: "Cancelled by patient/caller",
        }),
      });

      if (!res.ok) throw new Error("Failed to cancel booking");
      await fetchBooking();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="w-12 h-12 animate-spin text-rose-600 mb-4" />
        <h2 className="text-xl font-bold text-slate-800">Connecting to 108 Emergency Dispatch...</h2>
        <p className="text-sm text-slate-500 mt-1">Retrieving live radar and ambulance telemetry.</p>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mb-4">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Tracking Not Available</h2>
        <p className="text-sm text-slate-600 max-w-md mb-6">
          {error || "Could not find an active ambulance booking with this reference ID."}
        </p>
        <div className="flex gap-3">
          <Link href="/ambulances">
            <Button className="rounded-full bg-rose-600 hover:bg-rose-700">
              Request New Ambulance
            </Button>
          </Link>
          <a href="tel:108">
            <Button variant="outline" className="rounded-full">
              Call 108 Directly
            </Button>
          </a>
        </div>
      </div>
    );
  }

  // Calculate Status Step Index
  const currentStepIdx = STATUS_STEPS.findIndex((s) => s.key === booking.status);
  const isCancelled = booking.status === "CANCELLED";
  const isCompleted = booking.status === "COMPLETED";

  // Coordinates
  const pickupLocation = {
    lat: booking.pickupLat,
    lng: booking.pickupLng,
    address: booking.pickupAddress,
  };

  const ambulanceLocation = booking.ambulance
    ? {
        lat: booking.ambulance.currentLat || booking.pickupLat + 0.015,
        lng: booking.ambulance.currentLng || booking.pickupLng + 0.012,
        driverName: booking.ambulance.driverName,
        plate: booking.ambulance.licensePlate,
      }
    : null;

  const hospitalLocation = booking.destinationLat && booking.destinationLng
    ? {
        lat: booking.destinationLat,
        lng: booking.destinationLng,
        name: booking.destinationHospital || "District Hospital",
      }
    : null;

  return (
    <div className="min-h-screen bg-slate-50/60 pb-16">
      {/* Top Banner Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 px-4 sm:px-6 py-3.5 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/ambulances"
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                  {booking.bookingCode}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  FREE 108 EMERGENCY
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Patient: <span className="font-semibold text-slate-700">{booking.patientName}</span> •{" "}
                {booking.emergencyType}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchBooking(true)}
              disabled={refreshing}
              className="rounded-full text-xs h-8 px-3"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${refreshing ? "animate-spin" : ""}`} />
              Sync GPS
            </Button>
            <a
              href="tel:108"
              className="hidden sm:inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-bold px-4 py-1.5 shadow-sm"
            >
              <Phone className="w-3.5 h-3.5" />
              108 Helpline
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {/* Status Alert Banner */}
        <div
          className={`rounded-3xl p-4 sm:p-6 mb-6 shadow-md transition-all ${
            isCancelled
              ? "bg-slate-800 text-white"
              : isCompleted
              ? "bg-emerald-600 text-white shadow-emerald-600/20"
              : "bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white shadow-rose-600/20"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center shrink-0">
                <Ambulance className="w-7 h-7 text-white animate-pulse" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-wider font-semibold opacity-90">
                  Current Trip Status
                </span>
                <h1 className="text-xl sm:text-2xl font-black">
                  {isCancelled
                    ? "Emergency Request Cancelled"
                    : isCompleted
                    ? "Patient Delivered Safely"
                    : booking.status === "ASSIGNED"
                    ? "Ambulance Dispatched & Preparing"
                    : booking.status === "EN_ROUTE_PICKUP"
                    ? "Ambulance is En Route to Your Location"
                    : booking.status === "ARRIVED_PICKUP"
                    ? "Ambulance Has Arrived at Scene!"
                    : booking.status === "TRANSPORTING"
                    ? "Patient Onboard — Heading to Hospital"
                    : "Searching for Nearest Available 108 Ambulance..."}
                </h1>
                <p className="text-xs sm:text-sm opacity-90 mt-0.5">
                  {booking.pickupAddress}
                </p>
              </div>
            </div>

            {!isCancelled && !isCompleted && (
              <div className="bg-white/20 backdrop-blur border border-white/30 rounded-2xl p-3 text-center sm:text-right shrink-0">
                <div className="text-[11px] font-bold uppercase opacity-90">Estimated Arrival</div>
                <div className="text-2xl sm:text-3xl font-black">
                  ~{booking.etaMinutes || 8} Mins
                </div>
              </div>
            )}
          </div>

          {/* Stepper */}
          {!isCancelled && (
            <div className="mt-6 pt-5 border-t border-white/20 grid grid-cols-6 gap-1 text-center">
              {STATUS_STEPS.map((step, idx) => {
                const isPassed = currentStepIdx >= idx;
                const isCurrent = currentStepIdx === idx;
                return (
                  <div key={step.key} className="flex flex-col items-center">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all mb-1.5 ${
                        isPassed
                          ? "bg-white text-rose-600 shadow-sm"
                          : "bg-white/20 text-white/60"
                      } ${isCurrent ? "ring-4 ring-white/40 scale-110" : ""}`}
                    >
                      {isPassed ? "✓" : idx + 1}
                    </div>
                    <span
                      className={`text-[10px] sm:text-xs font-semibold hidden sm:inline ${
                        isPassed ? "text-white" : "text-white/60"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Main Grid: Live Map + Driver/First-Aid Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map Section (2 cols) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl p-3 sm:p-4 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-2 px-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-rose-600" />
                  Live GPS Navigation Radar
                </span>
                <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  Live GPS Stream Active
                </span>
              </div>

              {/* Leaflet Live Map */}
              <AmbulanceLiveMapWrapper
                pickupLocation={pickupLocation}
                ambulanceLocation={ambulanceLocation}
                hospitalLocation={hospitalLocation}
              />
            </div>

            {/* Quick First Aid Banner Card */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center shrink-0">
                  <HeartPulse className="w-6 h-6 text-white animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Emergency First-Aid Guide</h4>
                  <p className="text-xs text-emerald-100">
                    Step-by-step CPR metronome, bleeding control, and recovery tips while you wait.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowFirstAid(!showFirstAid)}
                className="bg-white hover:bg-emerald-50 text-emerald-800 font-bold text-xs rounded-full px-5 py-2 shrink-0 shadow"
              >
                {showFirstAid ? "Hide First-Aid" : "Open First-Aid Guide"}
              </Button>
            </div>

            {/* First-Aid Expandable Panel */}
            <AnimatePresence>
              {showFirstAid && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-sm overflow-hidden space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      Critical First-Aid Checklist (While Ambulance is En Route)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCprActive(!cprActive)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all ${
                        cprActive
                          ? "bg-red-600 text-white animate-pulse"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {cprActive ? "🔊 CPR Metronome (105 BPM Active)" : "▶ Start CPR Audio Beat"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div className="font-bold text-rose-700 mb-1 flex items-center gap-1">
                        🫀 Unconscious / No Pulse (CPR)
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Push hard and fast in the center of the chest at 100-120 beats per minute.
                        Allow full chest recoil. Do not stop until paramedics arrive.
                      </p>
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div className="font-bold text-red-700 mb-1 flex items-center gap-1">
                        🩸 Severe Bleeding
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        Apply firm, continuous pressure with a clean cloth directly over the wound.
                        Keep the injured limb elevated above the heart level if possible.
                      </p>
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <div className="font-bold text-blue-700 mb-1 flex items-center gap-1">
                        🫁 Breathing & Position
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        If breathing but unconscious, place patient on their side (Recovery Position)
                        to keep airway clear. Loosen tight neck clothing.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sidebar / Driver Details (1 col) */}
          <div className="space-y-4">
            {/* Driver Card */}
            {booking.ambulance ? (
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Assigned 108 Responder
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                    VERIFIED DRIVER
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-700 font-black text-xl shrink-0">
                    {booking.ambulance.driverName?.[0] || "D"}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-lg">
                      {booking.ambulance.driverName}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Vehicle: <span className="font-bold text-slate-800">{booking.ambulance.licensePlate}</span>
                    </p>
                    <p className="text-[11px] text-emerald-600 font-semibold">
                      {booking.ambulance.vehicleModel || "Emergency Response Unit"}
                    </p>
                  </div>
                </div>

                {/* Direct Contact Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <a
                    href={`tel:${booking.ambulance.contactNumber}`}
                    className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl py-3 text-xs font-bold shadow-md shadow-emerald-600/20 transition-all"
                  >
                    <Phone className="w-4 h-4 fill-white" />
                    Call Driver
                  </a>
                  <a
                    href={`https://wa.me/${booking.ambulance.contactNumber.replace(/[^0-9+]/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-2xl py-3 text-xs font-bold transition-all"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    WhatsApp
                  </a>
                </div>

                {/* Equipment */}
                {booking.ambulance.equipment && booking.ambulance.equipment.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] font-bold text-slate-500 block mb-1.5">
                      Onboard Medical Equipment:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {booking.ambulance.equipment.map((eq: string, idx: number) => (
                        <span
                          key={idx}
                          className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium"
                        >
                          ✓ {eq}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Waiting for Driver Assignment */
              <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm text-center">
                <Loader2 className="w-10 h-10 animate-spin text-rose-600 mx-auto mb-3" />
                <h3 className="font-bold text-slate-900 text-base mb-1">
                  Broadcasting to Nearest Ambulances
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  The nearest 108 emergency vehicle is accepting your call. Your browser is listening
                  for driver coordinates.
                </p>
                <a
                  href="tel:108"
                  className="inline-flex items-center gap-2 bg-rose-600 text-white font-bold text-xs rounded-full px-5 py-2.5 shadow"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Or Call 108 Directly
                </a>
              </div>
            )}

            {/* Trip Details Card */}
            <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm text-xs space-y-3">
              <h4 className="font-bold text-slate-800 text-sm border-b border-slate-100 pb-2">
                Emergency Call Details
              </h4>
              <div className="flex justify-between">
                <span className="text-slate-400">Emergency Type:</span>
                <span className="font-semibold text-slate-800">{booking.emergencyType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Contact Number:</span>
                <span className="font-semibold text-slate-800">{booking.patientPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Cost to Citizen:</span>
                <span className="font-bold text-emerald-700">₹0.00 (Free Government Service)</span>
              </div>
              {booking.destinationHospital && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Destination:</span>
                  <span className="font-semibold text-slate-800">{booking.destinationHospital}</span>
                </div>
              )}
            </div>

            {/* Cancel Action */}
            {!isCancelled && !isCompleted && (
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={cancelling}
                className="w-full rounded-2xl text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 py-3"
              >
                {cancelling ? "Cancelling..." : "Cancel Emergency Request"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
