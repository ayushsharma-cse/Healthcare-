// app/(pages)/ambulances/driver/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ambulance,
  Phone,
  Navigation,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Power,
  MapPin,
  Clock,
  ArrowRight,
  ShieldCheck,
  User,
  ExternalLink,
  Loader2,
  RefreshCw,
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AmbulanceDriverConsole() {
  const [identifier, setIdentifier] = useState("");
  const [ambulance, setAmbulance] = useState<any | null>(null);
  const [activeBooking, setActiveBooking] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Load saved identifier from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("ambulance_driver_identifier");
    if (saved) {
      setIdentifier(saved);
      loadDriverData(saved);
    }
  }, []);

  const loadDriverData = async (idToUse?: string) => {
    const target = (idToUse || identifier).trim();
    if (!target) return;

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/ambulances/driver/active?identifier=${encodeURIComponent(target)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to find ambulance with this license plate/phone.");
      }

      setAmbulance(data.ambulance);
      setActiveBooking(data.activeBooking);
      setIsOnline(data.ambulance.isAvailable);
      localStorage.setItem("ambulance_driver_identifier", target);
    } catch (err: any) {
      setErrorMsg(err.message || "Could not log into ambulance console.");
      setAmbulance(null);
    } finally {
      setLoading(false);
    }
  };

  // Live GPS telemetry broadcaster (every 8 seconds when online and active)
  useEffect(() => {
    if (!ambulance || !isOnline) return;

    const broadcastGps = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            await fetch(`/api/ambulances/${ambulance.id}/location`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              }),
            });
          } catch {
            // ignore broadcast hiccups
          }
        },
        null,
        { enableHighAccuracy: true }
      );
    };

    broadcastGps();
    const interval = setInterval(broadcastGps, 8000);
    return () => clearInterval(interval);
  }, [ambulance, isOnline]);

  // Periodic poll for new dispatches while online
  useEffect(() => {
    if (!ambulance) return;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/ambulances/driver/active?identifier=${encodeURIComponent(ambulance.licensePlate)}`
        );
        const data = await res.json();
        if (res.ok) {
          setActiveBooking(data.activeBooking);
        }
      } catch {
        // silent poll
      }
    };

    const interval = setInterval(poll, 4000);
    return () => clearInterval(interval);
  }, [ambulance]);

  // Toggle Availability
  const toggleAvailability = async () => {
    if (!ambulance) return;
    const newStatus = !isOnline;

    try {
      const res = await fetch("/api/ambulances/driver/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ambulanceId: ambulance.id,
          isAvailable: newStatus,
        }),
      });
      if (res.ok) {
        setIsOnline(newStatus);
      }
    } catch {
      alert("Failed to toggle online status");
    }
  };

  // Update Trip Lifecycle Status
  const updateTripStatus = async (nextStatus: string) => {
    if (!activeBooking) return;
    setStatusUpdating(true);

    try {
      const res = await fetch(`/api/ambulances/bookings/${activeBooking.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update trip status.");

      if (nextStatus === "COMPLETED") {
        setActiveBooking(null);
        setIsOnline(true);
        alert("Trip completed successfully! Ambulance marked available for next emergency.");
      } else {
        setActiveBooking(data.booking);
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("ambulance_driver_identifier");
    setAmbulance(null);
    setActiveBooking(null);
    setIdentifier("");
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Ambulance className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white flex items-center gap-2">
                108 Driver Console
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 font-semibold border border-emerald-500/30">
                  DISPATCH TERMINAL
                </span>
              </h1>
              <p className="text-xs text-slate-400">Emergency Response Vehicle System</p>
            </div>
          </div>

          {ambulance && (
            <button
              onClick={handleLogout}
              className="text-xs text-slate-400 hover:text-white flex items-center gap-1 bg-slate-800 px-3 py-1.5 rounded-full"
            >
              <LogOut className="w-3.5 h-3.5" />
              Switch Vehicle
            </button>
          )}
        </div>

        {/* Login Screen (if not identified) */}
        {!ambulance ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-800/80 border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl"
          >
            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400 mx-auto mb-3">
                <Radio className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-white">Log into Ambulance Console</h2>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Enter your vehicle license plate or registered driver mobile number to connect to
                the dispatch radar.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-red-900/40 border border-red-700/60 rounded-xl text-red-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadDriverData();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  License Plate Number or Driver Mobile
                </label>
                <input
                  className="w-full bg-slate-900 border border-slate-700 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-500 uppercase focus:border-emerald-500 outline-none"
                  placeholder="e.g. UK07AB1234 or +919876543210"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/30"
              >
                {loading ? "Connecting to Terminal..." : "Connect Terminal"}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-700/60 text-center text-xs text-slate-400">
              New vehicle?{" "}
              <Link href="/ambulances/register" className="text-emerald-400 hover:underline">
                Register your ambulance here
              </Link>
            </div>
          </motion.div>
        ) : (
          /* Logged In Driver Console */
          <div className="space-y-6">
            {/* Vehicle Card & Duty Status */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-3xl p-5 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg font-black text-white">{ambulance.licensePlate}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 font-semibold">
                      {ambulance.vehicleModel || "Ambulance"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Driver: <span className="text-slate-200 font-semibold">{ambulance.driverName}</span> •{" "}
                    Region: {ambulance.region}
                  </p>
                </div>

                {/* Duty Toggle Button */}
                <button
                  onClick={toggleAvailability}
                  className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full font-bold text-xs transition-all ${
                    isOnline
                      ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30 ring-2 ring-emerald-400/40"
                      : "bg-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  <Power className="w-4 h-4" />
                  {isOnline ? "DUTY: ONLINE (ACTIVE)" : "DUTY: OFFLINE"}
                </button>
              </div>

              {isOnline && (
                <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-emerald-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Broadcasting live GPS telemetry every 8s
                  </span>
                  <span className="text-slate-400">Ready for incoming dispatches</span>
                </div>
              )}
            </div>

            {/* Active Emergency Trip Card */}
            {activeBooking ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-red-950/60 border-2 border-red-600 rounded-3xl p-6 shadow-2xl relative overflow-hidden"
              >
                {/* Flashing Top Emergency Ribbon */}
                <div className="bg-red-600 text-white text-[11px] font-black uppercase tracking-widest py-1 px-4 -mx-6 -mt-6 mb-4 flex items-center justify-between">
                  <span>🚨 ACTIVE EMERGENCY DISPATCH</span>
                  <span>{activeBooking.bookingCode}</span>
                </div>

                <div className="space-y-4">
                  {/* Patient & Condition */}
                  <div>
                    <span className="text-[11px] font-bold text-red-300 uppercase">
                      Patient Condition
                    </span>
                    <h3 className="text-2xl font-black text-white">
                      {activeBooking.emergencyType}
                    </h3>
                    <p className="text-sm font-semibold text-slate-200 mt-0.5">
                      Patient: {activeBooking.patientName}
                    </p>
                  </div>

                  {/* Pickup Location */}
                  <div className="bg-slate-900/80 p-3.5 rounded-2xl border border-red-900/60">
                    <div className="text-[11px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-red-400" />
                      Pickup Spot:
                    </div>
                    <p className="text-sm font-bold text-white">{activeBooking.pickupAddress}</p>
                  </div>

                  {/* Google Maps Turn-by-Turn Navigation & Call Patient */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${activeBooking.pickupLat},${activeBooking.pickupLng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-2 bg-white hover:bg-slate-100 text-slate-950 font-extrabold text-sm py-3.5 rounded-2xl shadow-lg transition-transform active:scale-[0.98]"
                    >
                      <Navigation className="w-4 h-4 fill-slate-950" />
                      Navigate in Google Maps
                    </a>

                    <a
                      href={`tel:${activeBooking.patientPhone}`}
                      className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-lg transition-transform active:scale-[0.98]"
                    >
                      <Phone className="w-4 h-4 fill-white" />
                      Call Patient ({activeBooking.patientPhone})
                    </a>
                  </div>

                  {/* Trip Stage Actions */}
                  <div className="pt-3 border-t border-red-900/60 space-y-2">
                    <span className="text-[11px] font-bold uppercase text-slate-300 block">
                      Update Patient Trip Progress:
                    </span>

                    {activeBooking.status === "ASSIGNED" && (
                      <Button
                        onClick={() => updateTripStatus("EN_ROUTE_PICKUP")}
                        disabled={statusUpdating}
                        className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold rounded-2xl text-sm"
                      >
                        1. Started Trip Toward Patient (En Route)
                      </Button>
                    )}

                    {activeBooking.status === "EN_ROUTE_PICKUP" && (
                      <Button
                        onClick={() => updateTripStatus("ARRIVED_PICKUP")}
                        disabled={statusUpdating}
                        className="w-full h-12 bg-blue-500 hover:bg-blue-600 text-white font-extrabold rounded-2xl text-sm"
                      >
                        2. Arrived at Scene (Pickup Location)
                      </Button>
                    )}

                    {activeBooking.status === "ARRIVED_PICKUP" && (
                      <Button
                        onClick={() => updateTripStatus("TRANSPORTING")}
                        disabled={statusUpdating}
                        className="w-full h-12 bg-purple-500 hover:bg-purple-600 text-white font-extrabold rounded-2xl text-sm"
                      >
                        3. Patient Onboard — Heading to Hospital
                      </Button>
                    )}

                    {activeBooking.status === "TRANSPORTING" && (
                      <Button
                        onClick={() => updateTripStatus("COMPLETED")}
                        disabled={statusUpdating}
                        className="w-full h-12 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-2xl text-sm"
                      >
                        4. Patient Delivered Safely (Complete Trip)
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            ) : (
              /* No Active Trip — Radar Standby */
              <div className="bg-slate-800/60 border border-slate-700/80 rounded-3xl p-10 text-center">
                <div className="relative w-20 h-20 mx-auto mb-4 flex items-center justify-center">
                  <span className="absolute w-20 h-20 rounded-full bg-emerald-500/20 animate-ping" />
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <Radio className="w-6 h-6 animate-pulse" />
                  </div>
                </div>
                <h3 className="text-xl font-extrabold text-white">Radar Active • On Standby</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  You are online. Your phone will sound a loud alert when an emergency dispatch is
                  received in your area.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
