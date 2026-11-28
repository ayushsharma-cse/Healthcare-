"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Shield,
  Building2,
  Stethoscope,
  Mail,
  Lock,
  Phone,
  BadgeCheck,
  CheckCircle2,
  Loader2,
  ArrowRight,
  AlertCircle,
  MapPin,
  KeyRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type RoleTab = "PATIENT" | "AGENT" | "HOSPITAL";

interface HospitalOption {
  id: string;
  name: string;
  city: string;
}

const DISTRICTS = [
  "Almora",
  "Bageshwar",
  "Chamoli",
  "Champawat",
  "Dehradun",
  "Haridwar",
  "Nainital",
  "Pauri Garhwal",
  "Pithoragarh",
  "Rudraprayag",
  "Tehri Garhwal",
  "Udham Singh Nagar",
  "Uttarkashi",
];

const DEPARTMENTS = [
  "General Medicine",
  "Pediatrics",
  "Gynecology",
  "Orthopedics",
  "Cardiology",
  "Neurology",
  "Emergency & Trauma",
];

export default function SignupPage() {
  const router = useRouter();

  // Active Role Tab
  const [activeTab, setActiveTab] = useState<RoleTab>("PATIENT");

  // Shared Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Agent Specific
  const [organization, setOrganization] = useState("ASHA Health Worker");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [region, setRegion] = useState("Almora");

  // Hospital Specific
  const [hospitalRole, setHospitalRole] = useState<"HOSPITAL_ADMIN" | "DOCTOR">("DOCTOR");
  const [hospitals, setHospitals] = useState<HospitalOption[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState("");
  const [department, setDepartment] = useState("General Medicine");
  const [medicalCouncilNumber, setMedicalCouncilNumber] = useState("");
  const [passcode, setPasscode] = useState("");

  // State flags
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Fetch approved hospitals for hospital registration
  useEffect(() => {
    fetch("/api/hospitals")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setHospitals(data);
          if (data.length > 0) setSelectedHospitalId(data[0].id);
        }
      })
      .catch((err) => console.error("Error fetching hospitals for signup:", err));
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    const payload: any = {
      name,
      email,
      phone,
      password,
    };

    if (activeTab === "PATIENT") {
      payload.role = "PATIENT";
    } else if (activeTab === "AGENT") {
      payload.role = "AGENT";
      payload.organization = `${organization} (${region})`;
      payload.badgeNumber = badgeNumber;
    } else if (activeTab === "HOSPITAL") {
      payload.role = hospitalRole;
      payload.hospitalId = selectedHospitalId;
      if (hospitalRole === "DOCTOR") {
        payload.department = department;
        payload.medicalCouncilNumber = medicalCouncilNumber;
      } else {
        payload.passcode = passcode;
      }
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      setLoading(false);

      if (res.ok) {
        setSuccessMsg(
          "Account created successfully! Redirecting you to login..."
        );
        setTimeout(() => {
          router.push(`/login?email=${encodeURIComponent(email)}`);
        }, 1500);
      } else {
        setErrorMsg(data.message || "Registration failed. Please check inputs.");
      }
    } catch (err: any) {
      setLoading(false);
      setErrorMsg("Network error. Please try again later.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-teal-50/30 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl">
        <Link href="/" className="flex items-center justify-center gap-2 mb-3">
          <div className="h-10 w-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-200">
            <Building2 className="h-6 w-6" />
          </div>
          <span className="font-extrabold text-2xl text-slate-800 tracking-tight">
            Uttarakhand <span className="text-emerald-600">Swasthya</span>
          </span>
        </Link>
        <h2 className="text-center text-3xl font-black text-slate-900 tracking-tight">
          Create Your Account
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-bold text-emerald-600 hover:text-emerald-700 underline"
          >
            Sign in here
          </Link>
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl shadow-slate-200/70 rounded-3xl border border-slate-100">
          {/* ── Role Selector Tabs ── */}
          <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl mb-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab("PATIENT");
                setErrorMsg("");
              }}
              className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === "PATIENT"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <User className="h-4 w-4 mb-1 text-emerald-600" />
              Citizen / Patient
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("AGENT");
                setErrorMsg("");
              }}
              className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === "AGENT"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Shield className="h-4 w-4 mb-1 text-blue-600" />
              Field Agent
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("HOSPITAL");
                setErrorMsg("");
              }}
              className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === "HOSPITAL"
                  ? "bg-white text-emerald-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Stethoscope className="h-4 w-4 mb-1 text-teal-600" />
              Hospital Staff
            </button>
          </div>

          {/* Role Header Banner */}
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex items-start gap-3">
            <div className="p-2 rounded-xl bg-emerald-600 text-white shrink-0 mt-0.5">
              {activeTab === "PATIENT" ? (
                <User className="h-5 w-5" />
              ) : activeTab === "AGENT" ? (
                <Shield className="h-5 w-5" />
              ) : (
                <Building2 className="h-5 w-5" />
              )}
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-sm">
                {activeTab === "PATIENT"
                  ? "Citizen / Patient Registration"
                  : activeTab === "AGENT"
                  ? "Field Coordinator & Emergency Agent"
                  : "Government Medical Authority Portal"}
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {activeTab === "PATIENT"
                  ? "Book online OPD slots across Uttarakhand government hospitals, check live wait times, and view digital prescriptions."
                  : activeTab === "AGENT"
                  ? "Assigned to ASHA workers, emergency coordinators, and ambulance drivers to assist rural citizens."
                  : "Authorized hospital administration and doctors to manage departments, slots, and patient queues."}
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleRegister} className="space-y-4">
            {/* Common: Full Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  type="text"
                  required
                  placeholder={
                    activeTab === "HOSPITAL" && hospitalRole === "DOCTOR"
                      ? "Dr. Rajesh Sharma"
                      : "Enter your full name"
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-10 h-11 rounded-xl"
                />
              </div>
            </div>

            {/* Common: Email & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    type="email"
                    required
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    type="tel"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-10 h-11 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* ── AGENT SPECIFIC FIELDS ── */}
            {activeTab === "AGENT" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-4 pt-2 border-t border-slate-100"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Organization / Wing
                    </label>
                    <select
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="ASHA Health Worker">ASHA Health Worker</option>
                      <option value="108 Emergency Crew">108 Emergency Crew</option>
                      <option value="District Health Volunteer">District Health Volunteer</option>
                      <option value="Community Health Officer (CHO)">Community Health Officer (CHO)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Assigned District
                    </label>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      {DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Agent Badge ID / Worker ID
                  </label>
                  <div className="relative">
                    <BadgeCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      type="text"
                      required
                      placeholder="e.g. UK-ASHA-2026-4412"
                      value={badgeNumber}
                      onChange={(e) => setBadgeNumber(e.target.value)}
                      className="pl-10 h-11 rounded-xl"
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {/* ── HOSPITAL SPECIFIC FIELDS ── */}
            {activeTab === "HOSPITAL" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-4 pt-2 border-t border-slate-100"
              >
                {/* Hospital Role Switcher */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Select Your Hospital Position
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setHospitalRole("DOCTOR")}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        hospitalRole === "DOCTOR"
                          ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      Medical Doctor
                    </button>
                    <button
                      type="button"
                      onClick={() => setHospitalRole("HOSPITAL_ADMIN")}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                        hospitalRole === "HOSPITAL_ADMIN"
                          ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                          : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      Hospital Administrator
                    </button>
                  </div>
                </div>

                {/* Hospital Dropdown */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Select Associated Government Hospital / PHC
                  </label>
                  <select
                    value={selectedHospitalId}
                    onChange={(e) => setSelectedHospitalId(e.target.value)}
                    className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                  >
                    {hospitals.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.city})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor Specific Fields */}
                {hospitalRole === "DOCTOR" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Department / Specialty
                      </label>
                      <select
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                      >
                        {DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Medical Council Reg. No.
                      </label>
                      <Input
                        type="text"
                        required
                        placeholder="e.g. UKMC-12499"
                        value={medicalCouncilNumber}
                        onChange={(e) => setMedicalCouncilNumber(e.target.value)}
                        className="h-11 rounded-xl"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Hospital Admin Passcode
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input
                        type="password"
                        required
                        placeholder="Enter authority passcode (e.g. UK_GOVT_ADMIN_2026)"
                        value={passcode}
                        onChange={(e) => setPasscode(e.target.value)}
                        className="pl-10 h-11 rounded-xl"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Default government hospital passcode:{" "}
                      <code className="text-slate-600 font-bold">UK_GOVT_ADMIN_2026</code>
                    </p>
                  </div>
                )}
              </motion.div>
            )}

            {/* Common: Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    type="password"
                    required
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 h-11 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    type="password"
                    required
                    placeholder="Re-type password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 h-11 rounded-xl"
                  />
                </div>
              </div>
            </div>

            {/* Error & Success Messages */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-lg shadow-emerald-200 gap-2 mt-4"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  Complete Registration
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
