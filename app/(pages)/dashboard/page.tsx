"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CalendarPlus,
  MapPin,
  Ambulance,
  Video,
  Bot,
  Stethoscope,
  PhoneCall,
  ShieldAlert,
  Clock,
  ArrowRight,
  Activity,
  HeartPulse,
  FileText,
  UserCheck,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface AppointmentItem {
  id: string;
  type: string;
  status: string;
  paymentStatus: string;
  startTime: string;
  endTime: string;
  hospital?: {
    name: string;
    city: string;
    phone: string;
    address: string;
  };
  doctor?: {
    name: string;
    specialty: string;
  };
  service?: {
    name: string;
    price: number;
  };
  prescription?: {
    id: string;
    createdAt: string;
    notes?: string;
  } | null;
}

export default function PatientDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(true);

  // Redirect if not signed in
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  // Fetch appointments for this user
  useEffect(() => {
    if (status === "authenticated") {
      fetch("/api/appointments")
        .then((res) => {
          if (!res.ok) throw new Error("Failed to load");
          return res.json();
        })
        .then((data) => {
          if (Array.isArray(data)) {
            setAppointments(data);
          }
        })
        .catch((err) => {
          console.error("Could not fetch user appointments:", err);
        })
        .finally(() => {
          setLoadingAppointments(false);
        });
    }
  }, [status]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-9 w-9 animate-spin text-emerald-600" />
          <p className="text-sm font-semibold text-slate-600">Loading your health dashboard...</p>
        </div>
      </div>
    );
  }

  const user = session?.user;

  const FACILITIES = [
    {
      title: "Book OPD Appointment",
      description: "Schedule hospital visits across 14+ Government District Hospitals, CHCs & PHCs.",
      icon: CalendarPlus,
      href: "/appointments/hospitals",
      badge: "Primary Care & OPD",
      badgeColor: "bg-emerald-100 text-emerald-800",
      cta: "Book OPD Slot",
      accent: "from-emerald-500 to-teal-600",
    },
    {
      title: "Hospitals & PHCs Near Me",
      description: "Live GPS map of Uttarakhand medical centers, emergency wards, and specialties.",
      icon: MapPin,
      href: "/hospitals-near-me",
      badge: "Live GPS Map",
      badgeColor: "bg-blue-100 text-blue-800",
      cta: "Explore Map",
      accent: "from-blue-500 to-indigo-600",
    },
    {
      title: "Emergency Ambulance 108",
      description: "Request fast emergency ambulance support or register ambulance vehicles.",
      icon: Ambulance,
      href: "/ambulances",
      badge: "24x7 Emergency",
      badgeColor: "bg-rose-100 text-rose-800",
      cta: "Ambulance Network",
      accent: "from-rose-500 to-red-600",
    },
    {
      title: "Online Teleconsultation",
      description: "Connect with certified government doctors virtually without mountain travel.",
      icon: Video,
      href: "/consultation",
      badge: "Telemedicine",
      badgeColor: "bg-purple-100 text-purple-800",
      cta: "Start Consultation",
      accent: "from-purple-500 to-indigo-600",
    },
    {
      title: "AI Swasthya Health Assistant",
      description: "24/7 AI-driven symptom guidance, first aid support, and medical triage.",
      icon: Bot,
      href: "/chat",
      badge: "AI Powered",
      badgeColor: "bg-amber-100 text-amber-800",
      cta: "Chat with AI",
      accent: "from-amber-500 to-orange-600",
    },
    {
      title: "Specialist Care Services",
      description: "Explore pediatrics, cardiology, orthopedics, maternal care, and general medicine.",
      icon: Stethoscope,
      href: "/services",
      badge: "Specialties",
      badgeColor: "bg-teal-100 text-teal-800",
      cta: "View Services",
      accent: "from-teal-500 to-emerald-600",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16">
      {/* ── Top Header Bar ── */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  <UserCheck className="h-3.5 w-3.5" />
                  Verified Citizen Portal
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Uttarakhand Swasthya Mission
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Namaste, {user?.name || "Citizen"}! 👋
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Welcome to your citizen health dashboard. Choose a facility or service below.
              </p>
            </div>

            {/* Quick emergency hotlines */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <a
                href="tel:108"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors text-xs font-bold shadow-sm"
              >
                <PhoneCall className="h-4 w-4 text-rose-600" />
                <span>Ambulance: 108</span>
              </a>
              <a
                href="tel:104"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100 transition-colors text-xs font-bold shadow-sm"
              >
                <HeartPulse className="h-4 w-4 text-emerald-600" />
                <span>Health Helpline: 104</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-10">
        {/* ── Section 1: Choose Your Healthcare Facility ── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Building2 className="h-5 w-5 text-emerald-600" />
                Choose Healthcare Facility & Services
              </h2>
              <p className="text-xs text-slate-500">
                Direct access to Uttarakhand state public healthcare, OPD slots, and emergency networks.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FACILITIES.map((facility) => {
              const Icon = facility.icon;
              return (
                <Link
                  key={facility.title}
                  href={facility.href}
                  className="group relative bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-xl hover:border-emerald-300 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${facility.accent} flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${facility.badgeColor}`}>
                        {facility.badge}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      {facility.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {facility.description}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:translate-x-1 transition-transform">
                    <span>{facility.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ── Section 2: Recent Appointments & Consultations ── */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Calendar className="h-5 w-5 text-emerald-600" />
                My Appointments & OPD Bookings
              </h2>
              <p className="text-xs text-slate-500">
                Track your active appointments, consulting doctors, and visit timings.
              </p>
            </div>
            <Link href="/appointments/hospitals">
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-200 gap-1.5">
                <CalendarPlus className="h-4 w-4" />
                Book New OPD Slot
              </Button>
            </Link>
          </div>

          <div className="mt-6">
            {loadingAppointments ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600 mb-2" />
                <p className="text-xs font-medium">Fetching your appointments...</p>
              </div>
            ) : appointments.length === 0 ? (
              <div className="py-12 px-4 rounded-2xl bg-slate-50/70 border border-dashed border-slate-200 text-center flex flex-col items-center">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <Calendar className="h-6 w-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No scheduled appointments yet</h4>
                <p className="text-xs text-slate-500 max-w-md mt-1 mb-4">
                  You haven&apos;t booked an OPD appointment yet. Select a government hospital or PHC to book an in-person or video consultation.
                </p>
                <Link href="/appointments/hospitals">
                  <Button
                    variant="outline"
                    className="border-emerald-300 text-emerald-700 hover:bg-emerald-50 rounded-xl text-xs font-bold"
                  >
                    Browse Government Hospitals
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {appointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/60 p-3 rounded-2xl transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Activity className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-slate-900">
                            {apt.hospital?.name || "Government Hospital"}
                          </h4>
                          <span
                            className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                              apt.status === "CONFIRMED"
                                ? "bg-emerald-100 text-emerald-800"
                                : apt.status === "COMPLETED"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {apt.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {apt.service?.name || "General OPD"} &bull; {apt.doctor?.name || "Attending Medical Officer"}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 font-medium">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {new Date(apt.startTime).toLocaleDateString("en-IN", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                            {" at "}
                            {new Date(apt.startTime).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <span>&bull;</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {apt.hospital?.city || "Uttarakhand"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end md:self-center">
                      {apt.type === "VIDEO_CALL" && apt.status !== "CANCELED" && (
                        <Link href={`/consultation?roomID=${apt.id}`}>
                          <Button
                            size="sm"
                            className="text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 text-white"
                          >
                            <Video className="h-3.5 w-3.5 mr-1" />
                            Join Video
                          </Button>
                        </Link>
                      )}

                      {/* Digital Prescription Download Button */}
                      {(apt.prescription || apt.status === "COMPLETED") && (
                        <Link href={`/prescriptions/${apt.prescription?.id || apt.id}`}>
                          <Button
                            size="sm"
                            className="text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-sm"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            E-Prescription
                          </Button>
                        </Link>
                      )}

                      <Link href={`/appointments/confirmation/${apt.id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs font-bold rounded-xl border-slate-200 hover:bg-slate-50"
                        >
                          View Slip
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Section 3: Mountain Healthcare Health Tips & Advisory ── */}
        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-emerald-700/10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-emerald-50 mb-3">
                Uttarakhand Health Bulletin &bull; Hill Region Care
              </span>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                Health Care Across All 13 Hill Districts
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-emerald-100 leading-relaxed">
                Primary Health Centers (PHCs) and Community Health Centers (CHCs) in Dwarahat, Someshwar, Ranikhet, Almora, and beyond are equipped with emergency first aid, telemedicine video consultation, and 108 ambulance dispatch.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link href="/hospitals-near-me">
                <Button className="w-full sm:w-auto bg-white hover:bg-emerald-50 text-emerald-800 rounded-xl font-bold text-xs shadow-md">
                  View Map of All PHCs
                </Button>
              </Link>
              <Link href="/chat">
                <Button
                  variant="outline"
                  className="w-full sm:w-auto border-white/40 text-white hover:bg-white/10 rounded-xl font-bold text-xs"
                >
                  Consult AI Assistant
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
