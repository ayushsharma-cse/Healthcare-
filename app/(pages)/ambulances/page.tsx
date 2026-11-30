// app/(pages)/ambulances/page.tsx
"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Ambulance,
  Phone,
  AlertTriangle,
  MapPin,
  Clock,
  Shield,
  Activity,
  HeartPulse,
  Navigation,
  CheckCircle2,
  Calendar,
  Search,
  ExternalLink,
  ChevronRight,
  Info,
  Truck,
  HeartHandshake,
  UserCheck,
  Loader2,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const EMERGENCY_TYPES = [
  { id: "Cardiac / Heart Attack", label: "Cardiac / Heart / Stroke", icon: "🫀", color: "from-red-500 to-rose-600" },
  { id: "Accident / Trauma", label: "Accident / Severe Bleeding", icon: "🩸", color: "from-amber-500 to-red-600" },
  { id: "Respiratory / Oxygen", label: "Breathing / Oxygen Needed", icon: "🫁", color: "from-blue-500 to-indigo-600" },
  { id: "Maternity / Labor", label: "Maternity / Pregnancy Labor", icon: "🤰", color: "from-pink-500 to-rose-500" },
  { id: "General Emergency", label: "General Medical Emergency", icon: "🩹", color: "from-emerald-500 to-teal-600" },
];

export default function AmbulanceBookingHub() {
  const router = useRouter();
  const { data: session } = useSession();

  const [activeTab, setActiveTab] = useState<"sos" | "schedule" | "directory">("sos");

  // SOS Form State
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [selectedEmergency, setSelectedEmergency] = useState("Cardiac / Heart Attack");
  const [pickupAddress, setPickupAddress] = useState("Locating your address...");
  const [pickupCoords, setPickupCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Scheduled Booking Form State
  const [schedType, setSchedType] = useState<string>("BASIC_LIFE_SUPPORT");
  const [schedPickup, setSchedPickup] = useState("");
  const [schedHospital, setSchedHospital] = useState("");
  const [schedNotes, setSchedNotes] = useState("");

  // Directory State
  const [regionFilter, setRegionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "APPROVED" | "PENDING_REVIEW">("ALL");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [dirList, setDirList] = useState<any[]>([]);
  const [dirLoading, setDirLoading] = useState(false);

  // Pre-fill user session details
  useEffect(() => {
    if (session?.user) {
      if (session.user.name && !patientName) setPatientName(session.user.name);
      if ((session.user as any).phone && !patientPhone) setPatientPhone((session.user as any).phone);
    }
  }, [session]);

  // Auto-detect GPS Coordinates
  const detectLocation = () => {
    if (!navigator.geolocation) {
      setPickupAddress("GPS not supported on this browser. Please type location.");
      setPickupCoords({ lat: 30.3165, lng: 78.0322 }); // Dehradun fallback
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPickupCoords({ lat, lng });

        // Reverse geocode with OpenStreetMap Nominatim
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          );
          const data = await res.json();
          if (data && data.display_name) {
            setPickupAddress(data.display_name);
          } else {
            setPickupAddress(`Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`);
          }
        } catch {
          setPickupAddress(`GPS: ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        } finally {
          setGpsLoading(false);
        }
      },
      (err) => {
        console.warn("Geolocation error:", err);
        setPickupCoords({ lat: 30.3165, lng: 78.0322 });
        setPickupAddress("Near District Hospital, Dehradun (Default GPS)");
        setGpsLoading(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  useEffect(() => {
    detectLocation();
  }, []);

  // Fetch Directory Data
  const fetchDirectory = async (overrideStatus?: string, overrideAvailable?: boolean) => {
    setDirLoading(true);
    try {
      const params = new URLSearchParams();
      if (regionFilter.trim()) params.set("region", regionFilter.trim());
      
      const isAvail = overrideAvailable !== undefined ? overrideAvailable : availableOnly;
      if (isAvail) params.set("available", "true");

      const currStatus = overrideStatus !== undefined ? overrideStatus : statusFilter;
      if (currStatus && currStatus !== "ALL") {
        params.set("status", currStatus);
      }

      const res = await fetch(`/api/ambulances?${params.toString()}`);
      const data = await res.json();
      setDirList(Array.isArray(data) ? data : []);
    } catch {
      setDirList([]);
    } finally {
      setDirLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "directory") {
      fetchDirectory();
    }
  }, [activeTab]);

  // Handle Emergency 1-Click SOS Booking
  const handleEmergencySOS = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    const name = patientName.trim() || "Emergency Patient";
    const phone = patientPhone.trim();

    if (!phone) {
      setErrorMessage("Please enter an active contact phone number so the ambulance driver can reach you.");
      return;
    }

    setBookingLoading(true);

    try {
      const payload = {
        patientName: name,
        patientPhone: phone,
        pickupAddress: pickupAddress || "Emergency GPS Location",
        pickupLat: pickupCoords?.lat || 30.3165,
        pickupLng: pickupCoords?.lng || 78.0322,
        emergencyType: selectedEmergency,
        severity: "CRITICAL",
        isFreeService: true,
      };

      const res = await fetch("/api/ambulances/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to dispatch ambulance.");

      const bookingId = data.booking?.id || data.booking?.bookingCode;
      router.push(`/ambulances/tracking/${bookingId}`);
    } catch (err: any) {
      setErrorMessage(err.message || "Emergency dispatch failed. Please call 108 directly.");
    } finally {
      setBookingLoading(false);
    }
  };

  // Handle Scheduled Booking
  const handleScheduledBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!patientPhone.trim()) {
      setErrorMessage("Please enter your contact phone number.");
      return;
    }

    setBookingLoading(true);
    try {
      const payload = {
        patientName: patientName.trim() || "Patient",
        patientPhone: patientPhone.trim(),
        pickupAddress: schedPickup.trim() || pickupAddress,
        pickupLat: pickupCoords?.lat || 30.3165,
        pickupLng: pickupCoords?.lng || 78.0322,
        destinationHospital: schedHospital.trim() || "City District Hospital",
        emergencyType: "Scheduled Patient Transport",
        severity: "MODERATE",
        ambulanceType: schedType,
        patientNotes: schedNotes.trim() || undefined,
        isFreeService: true,
      };

      const res = await fetch("/api/ambulances/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to book ambulance.");

      const bookingId = data.booking?.id || data.booking?.bookingCode;
      router.push(`/ambulances/tracking/${bookingId}`);
    } catch (err: any) {
      setErrorMessage(err.message || "Booking failed.");
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-50/40 via-white to-slate-50 py-10 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        {/* Top Emergency 108 Hotline Bar */}
        <div className="bg-rose-600 text-white rounded-3xl p-4 sm:p-5 shadow-lg shadow-rose-600/20 mb-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center shrink-0">
              <Ambulance className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-100">
                Government of India • National Health Mission
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold">
                Emergency 108 Ambulance Dispatch Service
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <a
              href="tel:108"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-white text-rose-700 hover:bg-rose-50 font-bold px-5 py-2.5 rounded-full text-sm shadow-md transition-all"
            >
              <Phone className="w-4 h-4 fill-rose-700" />
              Direct Call 108
            </a>
            <Link
              href="/ambulances/register"
              className="text-xs text-rose-100 hover:text-white underline underline-offset-4 hidden md:inline"
            >
              Register Ambulance
            </Link>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border border-slate-200 bg-white p-1.5 rounded-2xl shadow-sm max-w-md mx-auto mb-8">
          <button
            onClick={() => setActiveTab("sos")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === "sos"
                ? "bg-rose-600 text-white shadow-md shadow-rose-600/20"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            Instant SOS
          </button>
          <button
            onClick={() => setActiveTab("schedule")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === "schedule"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calendar className="w-4 h-4" />
            Book Transport
          </button>
          <button
            onClick={() => setActiveTab("directory")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === "directory"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Search className="w-4 h-4" />
            Fleet Directory
          </button>
        </div>

        {/* Error Notification */}
        {errorMessage && (
          <div className="max-w-2xl mx-auto mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* TAB 1: INSTANT 1-CLICK SOS DISPATCH */}
        {activeTab === "sos" && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto bg-white border border-rose-100 rounded-3xl shadow-xl p-6 sm:p-10"
          >
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold uppercase tracking-wider mb-2">
                ⚡ 1-Click Life-Saving Dispatch • 100% Free
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Emergency Ambulance SOS
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Zero payment friction. Dispatches the nearest available 108 ambulance to your exact GPS coordinates.
              </p>
            </div>

            {/* GPS Pickup Location Bar */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-2">
                <span className="flex items-center gap-1.5 text-rose-600">
                  <MapPin className="w-4 h-4" />
                  Your Pickup GPS Location
                </span>
                <button
                  type="button"
                  onClick={detectLocation}
                  disabled={gpsLoading}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold flex items-center gap-1"
                >
                  {gpsLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Re-detect GPS"}
                </button>
              </div>
              <input
                className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-800 focus:outline-none focus:border-rose-500"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Detecting your location..."
              />
              <p className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1">
                <Info className="w-3 h-3" />
                You can edit the address manually if booking for a patient at another location.
              </p>
            </div>

            {/* Emergency Condition Triage */}
            <div className="mb-6">
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5">
                Select Patient Condition (Helps Paramedics Prepare):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EMERGENCY_TYPES.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setSelectedEmergency(type.id)}
                    className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all ${
                      selectedEmergency === type.id
                        ? "border-rose-600 bg-rose-50/70 shadow-sm ring-2 ring-rose-500/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <span className="text-2xl">{type.icon}</span>
                    <span className="text-xs sm:text-sm font-bold text-slate-800">
                      {type.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Contact Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Patient or Caller Name
                </label>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 outline-none"
                  placeholder="e.g. Ramesh Chandra"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Mobile Number *
                </label>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-rose-500 outline-none"
                  placeholder="+91 9876543210"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Big SOS Dispatch Button */}
            <Button
              type="button"
              onClick={() => handleEmergencySOS()}
              disabled={bookingLoading}
              className="w-full h-14 rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 text-white font-extrabold text-base tracking-wide shadow-xl shadow-rose-600/30 transition-transform active:scale-[0.98]"
            >
              {bookingLoading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Searching & Dispatching Nearest Ambulance...
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Ambulance className="w-5 h-5 animate-bounce" />
                  DISPATCH 108 AMBULANCE NOW (FREE)
                </div>
              )}
            </Button>

            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                100% Free Public Service (₹0)
              </span>
              <span>Avg response: 8-12 mins</span>
            </div>
          </motion.div>
        )}

        {/* TAB 2: SCHEDULED PATIENT TRANSPORT */}
        {activeTab === "schedule" && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-3xl shadow-xl p-6 sm:p-10"
          >
            <div className="text-center mb-6">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider mb-2">
                Planned Transfers
              </span>
              <h3 className="text-2xl font-bold text-slate-900">
                Book Patient Transport
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                For hospital discharges, routine inter-facility transfers, or specialized ICU transport.
              </p>
            </div>

            <form onSubmit={handleScheduledBooking} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ambulance Category Needed
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: "BASIC_LIFE_SUPPORT", label: "Basic Support (BLS)", desc: "Oxygen & Stretcher" },
                    { id: "ADVANCED_LIFE_SUPPORT", label: "Advanced ICU (ALS)", desc: "Ventilator & Paramedic" },
                    { id: "PATIENT_TRANSPORT", label: "Transport (PTS)", desc: "Wheelchair / Non-critical" },
                  ].map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => setSchedType(cat.id)}
                      className={`cursor-pointer border rounded-2xl p-3 text-left transition-all ${
                        schedType === cat.id
                          ? "border-emerald-600 bg-emerald-50 text-slate-900 ring-2 ring-emerald-500/20"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="text-xs font-bold">{cat.label}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{cat.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Name *
                  </label>
                  <input
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pickup Address
                </label>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                  value={schedPickup || pickupAddress}
                  onChange={(e) => setSchedPickup(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination Hospital / Clinic
                </label>
                <input
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                  placeholder="e.g. AIIMS Rishikesh / Max Super Speciality Hospital"
                  value={schedHospital}
                  onChange={(e) => setSchedHospital(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Special Instructions / Medical Notes (Optional)
                </label>
                <textarea
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                  rows={2}
                  placeholder="e.g. Oxygen cylinder required continuously, 3rd floor without elevator"
                  value={schedNotes}
                  onChange={(e) => setSchedNotes(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                disabled={bookingLoading}
                className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md"
              >
                {bookingLoading ? "Confirming Booking..." : "Confirm Ambulance Request"}
              </Button>
            </form>
          </motion.div>
        )}

        {/* TAB 3: AMBULANCE FLEET DIRECTORY */}
        {activeTab === "directory" && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Filter Bar */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="flex-1 w-full sm:w-auto flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-full px-4 py-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <input
                    className="bg-transparent border-none outline-none text-xs sm:text-sm w-full"
                    placeholder="Search by city or district (e.g. Dehradun, Haridwar)..."
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && fetchDirectory()}
                  />
                </div>
                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={availableOnly}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setAvailableOnly(val);
                        fetchDirectory(statusFilter, val);
                      }}
                      className="rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    Available Only
                  </label>
                  <Button
                    onClick={() => fetchDirectory()}
                    className="rounded-full bg-slate-900 hover:bg-slate-800 text-xs px-5"
                  >
                    Filter
                  </Button>
                </div>
              </div>

              {/* Status Filter Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-medium text-slate-500 mr-1">Status:</span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("ALL");
                    fetchDirectory("ALL");
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    statusFilter === "ALL"
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All Fleet ({dirList.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("APPROVED");
                    fetchDirectory("APPROVED");
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    statusFilter === "APPROVED"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Verified & Active
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("PENDING_REVIEW");
                    fetchDirectory("PENDING_REVIEW");
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    statusFilter === "PENDING_REVIEW"
                      ? "bg-amber-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Under Verification
                </button>
              </div>
            </div>

            {/* List */}
            {dirLoading ? (
              <div className="text-center py-12 text-slate-500 text-sm flex items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                Loading ambulance fleet...
              </div>
            ) : dirList.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-3xl border border-slate-200 text-slate-500 text-sm">
                No ambulances registered yet matching your criteria. You can register your vehicle below!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dirList.map((amb) => (
                  <div
                    key={amb.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col justify-between gap-3 hover:border-emerald-300 transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-slate-900 text-base">{amb.driverName}</span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {amb.status === "APPROVED" ? (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-emerald-100 text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-amber-100 text-amber-800">
                              <Clock className="w-3 h-3" /> Under Review
                            </span>
                          )}
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              amb.isAvailable
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {amb.isAvailable ? "Available" : "On Trip"}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-500 space-y-1">
                        <p>
                          <span className="font-medium text-slate-700">Vehicle:</span>{" "}
                          <span className="font-mono font-semibold text-slate-800">{amb.licensePlate}</span>{" "}
                          ({amb.vehicleModel || "Ambulance"})
                        </p>
                        <p>
                          <span className="font-medium text-slate-700">Region:</span> {amb.region}
                        </p>
                        {amb.type && (
                          <p>
                            <span className="font-medium text-slate-700">Type:</span>{" "}
                            {amb.type.replace(/_/g, " ")}
                          </p>
                        )}
                        {amb.hospital?.name && (
                          <p>
                            <span className="font-medium text-slate-700">Hospital:</span>{" "}
                            {amb.hospital.name}
                          </p>
                        )}

                        {Array.isArray(amb.equipment) && amb.equipment.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {amb.equipment.slice(0, 3).map((eq: string, idx: number) => (
                              <span key={idx} className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                                {eq}
                              </span>
                            ))}
                            {amb.equipment.length > 3 && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded-md">
                                +{amb.equipment.length - 3} more
                              </span>
                            )}
                          </div>
                        )}

                        {amb.status === "PENDING_REVIEW" && (
                          <div className="mt-2 text-[11px] bg-amber-50 text-amber-800 p-2 rounded-xl border border-amber-200/60">
                            Awaiting Super Admin document verification before 1-Click SOS emergency auto-dispatch.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-slate-100">
                      <a
                        href={`tel:${amb.contactNumber}`}
                        className="flex-1 text-center rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 transition-colors"
                      >
                        Call {amb.contactNumber}
                      </a>
                      <a
                        href={`https://wa.me/${amb.contactNumber.replace(/[^0-9+]/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 text-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold py-2 transition-colors"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Quick Driver Action Footer */}
        <div className="mt-12 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Truck className="w-8 h-8 text-emerald-600" />
            <div>
              <h4 className="text-sm font-bold text-slate-900">Are you an Ambulance Driver?</h4>
              <p className="text-xs text-slate-500">
                Register your vehicle or log into your driver dispatch console to receive emergency rides.
              </p>
            </div>
          </div>
          <div className="flex gap-2.5">
            <Link href="/ambulances/register">
              <Button variant="outline" className="rounded-full text-xs">
                Register Vehicle
              </Button>
            </Link>
            <Link href="/ambulances/driver">
              <Button className="rounded-full bg-slate-900 hover:bg-slate-800 text-xs">
                Driver Console
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
