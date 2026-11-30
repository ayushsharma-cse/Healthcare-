"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import {
  Truck,
  Phone,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Car,
  Loader2,
  KeyRound,
  ArrowLeft,
  MapPin,
  Trash2,
  RefreshCw,
  Power,
  Edit3,
  Clock,
  Building2,
} from "lucide-react";
import { toast } from "sonner";

interface VehicleData {
  id: string;
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  category: string;
  vehicleModel?: string | null;
  region: string;
  baseCity?: string | null;
  isAvailable: boolean;
  status: string;
  isPhoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
  hospital?: { name: string; city: string; phone?: string } | null;
}

export default function DriverManagePage() {
  // Authentication states
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  // Vehicle data states
  const [vehicle, setVehicle] = useState<VehicleData | null>(null);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Editable fields
  const [isAvailable, setIsAvailable] = useState(true);
  const [region, setRegion] = useState("");
  const [baseCity, setBaseCity] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Request OTP
  const handleSendOtp = async () => {
    const rawDigits = phone.replace(/[^0-9]/g, "");
    if (!rawDigits || rawDigits.length < 10) {
      toast.error("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (cooldown > 0) {
      toast.error(`Please wait ${cooldown}s before requesting a new OTP.`);
      return;
    }

    const tenDigits = rawDigits.slice(-10);
    const fullPhone = `+91${tenDigits}`;
    setPhone(`+91 ${tenDigits}`);
    setSendingOtp(true);

    try {
      const res = await fetch("/api/ambulances/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: fullPhone }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Failed to dispatch OTP via SMS.");
      }

      setIsOtpSent(true);
      setCooldown(data.cooldownSeconds || 60);
      toast.success(data.message || `OTP dispatched to ${fullPhone}`);
    } catch (err: any) {
      console.error("OTP send error:", err);
      toast.error(err.message || "Failed to send OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  // Verify OTP and fetch vehicle record
  const handleVerifyAndFetch = async () => {
    if (!otpCode || otpCode.trim().length !== 6) {
      toast.error("Please enter the 6-digit OTP code.");
      return;
    }

    const rawDigits = phone.replace(/[^0-9]/g, "");
    const cleanPhone = rawDigits.slice(-10);
    setVerifyingOtp(true);

    try {
      // 1. Verify via OTP route
      const verifyRes = await fetch("/api/ambulances/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `+91${cleanPhone}`, otp: otpCode.trim() }),
      });

      const verifyData = await verifyRes.json().catch(() => ({}));

      if (!verifyRes.ok) {
        throw new Error(verifyData.message || "Invalid or expired OTP code.");
      }

      setIsVerified(true);
      toast.success("Phone verified successfully! Fetching your vehicle...");

      // 2. Fetch vehicle record from manage API
      await loadVehicleRecord(cleanPhone, otpCode.trim());
    } catch (err: any) {
      console.error("Verification error:", err);
      toast.error(err.message || "Verification failed.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Load vehicle data
  const loadVehicleRecord = async (cleanPhone: string, otp?: string) => {
    setFetching(true);
    try {
      const query = new URLSearchParams({ phone: cleanPhone });
      if (otp) query.set("otp", otp);

      const res = await fetch(`/api/ambulances/manage?${query.toString()}`);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Vehicle record not found.");
      }

      const v = data.vehicle;
      setVehicle(v);
      setIsAvailable(Boolean(v.isAvailable));
      setRegion(v.region || "");
      setBaseCity(v.baseCity || "");
      setVehicleModel(v.vehicleModel || "");
      toast.success(`Welcome back, ${v.driverName}!`);
    } catch (err: any) {
      console.error("Error fetching vehicle:", err);
      toast.error(err.message || "No registered vehicle found for this number.");
    } finally {
      setFetching(false);
    }
  };

  // Save changes (Toggle Availability / Update Location)
  const handleSaveChanges = async (updatedAvailability?: boolean) => {
    if (!vehicle) return;
    setSaving(true);

    const newAvail = typeof updatedAvailability === "boolean" ? updatedAvailability : isAvailable;

    try {
      const rawDigits = phone.replace(/[^0-9]/g, "").slice(-10);
      const res = await fetch("/api/ambulances/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: rawDigits,
          otp: otpCode.trim() || undefined,
          isAvailable: newAvail,
          region,
          baseCity,
          vehicleModel,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Failed to update vehicle.");
      }

      setVehicle(data.vehicle);
      setIsAvailable(data.vehicle.isAvailable);
      toast.success(
        typeof updatedAvailability === "boolean"
          ? `Status switched to ${newAvail ? "AVAILABLE (Active for duty)" : "BUSY / OFF-DUTY"}`
          : "Vehicle details saved successfully!"
      );
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(err.message || "Failed to save updates.");
    } finally {
      setSaving(false);
    }
  };

  // Delete vehicle registration
  const handleDeleteVehicle = async () => {
    if (!vehicle) return;
    setDeleting(true);

    try {
      const rawDigits = phone.replace(/[^0-9]/g, "").slice(-10);
      const query = new URLSearchParams({
        phone: rawDigits,
      });
      if (otpCode) query.set("otp", otpCode.trim());

      const res = await fetch(`/api/ambulances/manage?${query.toString()}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.message || "Failed to delete vehicle registration.");
      }

      toast.success("Your vehicle listing has been deleted.");
      setVehicle(null);
      setIsVerified(false);
      setIsOtpSent(false);
      setOtpCode("");
      setShowDeleteModal(false);
    } catch (err: any) {
      console.error("Delete error:", err);
      toast.error(err.message || "Failed to delete vehicle.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 container mx-auto px-4 py-12 max-w-2xl">
        <div className="mb-6">
          <Link
            href="/ambulances"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Vehicles Directory
          </Link>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
            Driver Self-Service Portal
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Manage your vehicle availability, update service routes, or manage your listing.
          </p>
        </div>

        {/* STEP 1: Phone Authentication */}
        {!isVerified || !vehicle ? (
          <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center gap-2 mb-1">
              <Phone className="h-4 w-4 text-emerald-600" />
              <h2 className="font-bold text-slate-800 text-sm">Verify Registered Mobile Number</h2>
            </div>
            <p className="text-xs text-slate-500">
              Enter the mobile number associated with your registered ambulance or transport vehicle to access management controls.
            </p>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                  Driver Mobile Number
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      disabled={isOtpSent || sendingOtp || verifyingOtp}
                      className="rounded-xl border-slate-200 text-sm pl-9"
                    />
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  </div>
                  {!isOtpSent ? (
                    <Button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={sendingOtp || !phone.trim() || cooldown > 0}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs px-4"
                    >
                      {sendingOtp ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send OTP"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsOtpSent(false);
                        setOtpCode("");
                      }}
                      className="rounded-xl text-xs text-slate-600"
                    >
                      Change
                    </Button>
                  )}
                </div>
              </div>

              {isOtpSent && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3"
                >
                  <label className="text-xs font-semibold text-emerald-900 flex items-center justify-between">
                    <span>Enter 6-Digit SMS OTP</span>
                    <span className="text-[11px] font-normal text-slate-500">
                      {cooldown > 0 ? `Resend in ${cooldown}s` : ""}
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        type="text"
                        maxLength={6}
                        placeholder="123456"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="rounded-xl border-emerald-300 text-sm tracking-widest text-center font-bold pl-8"
                      />
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-600" />
                    </div>
                    <Button
                      type="button"
                      onClick={handleVerifyAndFetch}
                      disabled={verifyingOtp || fetching || otpCode.trim().length !== 6}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs px-4"
                    >
                      {verifyingOtp || fetching ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Verify & Access"
                      )}
                    </Button>
                  </div>

                  <div className="flex justify-between items-center pt-1 text-[11px] text-slate-500">
                    <span>Didn&apos;t receive code?</span>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={cooldown > 0 || sendingOtp}
                      className="font-semibold text-emerald-700 hover:underline disabled:opacity-50"
                    >
                      Resend SMS OTP
                    </button>
                  </div>
                </motion.div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Need to add a new vehicle?</span>
              <Link
                href="/ambulances/register"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Register New Vehicle →
              </Link>
            </div>
          </div>
        ) : (
          /* STEP 2: Driver Dashboard */
          <div className="space-y-6">
            {/* Vehicle Status Card */}
            <div className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-lg border border-emerald-100">
                    <Truck className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold text-slate-800">{vehicle.driverName}</h2>
                      <Badge
                        variant="outline"
                        className={
                          vehicle.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : vehicle.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }
                      >
                        {vehicle.status === "APPROVED"
                          ? "Approved & Listed"
                          : vehicle.status === "REJECTED"
                          ? "Review Rejected"
                          : "Pending Review"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      Plate: {vehicle.licensePlate} • Category: {vehicle.category.replace(/_/g, " ")}
                    </p>
                  </div>
                </div>

                {/* Quick Toggle Available / Busy */}
                <Button
                  onClick={() => handleSaveChanges(!isAvailable)}
                  disabled={saving}
                  className={`rounded-xl text-xs font-semibold px-4 py-2 transition-all flex items-center gap-2 ${
                    isAvailable
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                      : "bg-slate-200 hover:bg-slate-300 text-slate-700"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isAvailable ? (
                    "Available (Online)"
                  ) : (
                    "Mark as Busy (Offline)"
                  )}
                </Button>
              </div>

              {/* Status explanation alert */}
              {vehicle.status === "PENDING_REVIEW" && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <p className="font-semibold">Verification Underway</p>
                    <p className="mt-0.5 text-amber-700 leading-relaxed">
                      Your vehicle registration has been submitted and is currently being verified by the State Health Admin. Once approved, it will be visible in the public emergency directory.
                    </p>
                  </div>
                </div>
              )}

              {/* Editable Location and Route Details */}
              <div className="space-y-4 pt-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Update Service Region & Model
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Region / District
                    </label>
                    <Input
                      type="text"
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      placeholder="e.g. Dehradun, Nainital, Chamoli"
                      className="rounded-xl border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Base City / Coverage Area
                    </label>
                    <Input
                      type="text"
                      value={baseCity}
                      onChange={(e) => setBaseCity(e.target.value)}
                      placeholder="e.g. Rishikesh / Hill highway routes"
                      className="rounded-xl border-slate-200 text-sm"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Vehicle Model / Type
                    </label>
                    <Input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="e.g. Force Traveller BLS, Bolero 4x4 Camper"
                      className="rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    onClick={() => handleSaveChanges()}
                    disabled={saving}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs px-5"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Edit3 className="h-3.5 w-3.5 mr-1.5" />}
                    Save Location Updates
                  </Button>
                </div>
              </div>

              {/* Danger Zone: Delete Listing */}
              <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-rose-700">Delete Vehicle Registration</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Permanently remove this vehicle from the public directory and registry.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowDeleteModal(true)}
                  className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 text-xs shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete Vehicle
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-slate-200 space-y-4"
              >
                <div className="flex items-center gap-3 text-rose-600">
                  <div className="h-10 w-10 rounded-2xl bg-rose-50 flex items-center justify-center">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-base">Delete Vehicle Listing?</h3>
                    <p className="text-xs text-slate-500">This action cannot be undone.</p>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to remove vehicle listing <strong className="text-slate-800">{vehicle?.licensePlate}</strong> registered under <strong className="text-slate-800">{vehicle?.driverName}</strong>? It will no longer appear on the public directory.
                </p>

                <div className="flex gap-2 justify-end pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowDeleteModal(false)}
                    disabled={deleting}
                    className="rounded-xl text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={handleDeleteVehicle}
                    disabled={deleting}
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs px-4"
                  >
                    {deleting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                    Confirm Delete
                  </Button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>

      <Footer />
    </div>
  );
}
