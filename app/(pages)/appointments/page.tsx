"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Calendar,
  Building2,
  MapPin,
  Search,
  ChevronRight,
  Stethoscope,
  Video,
  Clock,
  ShieldCheck,
  LayoutDashboard,
  ArrowRight,
  Phone,
  Sparkles,
  HeartHandshake,
  FileText,
} from "lucide-react";
import { useSession } from "next-auth/react";

interface Hospital {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  specialties: string[];
  emergencyServices: boolean;
}

export default function AppointmentsHubPage() {
  const { data: session } = useSession();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCity, setSelectedCity] = useState("All");

  useEffect(() => {
    fetch("/api/hospitals")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setHospitals(data || []);
      })
      .catch((err) => console.error("Error loading hospitals:", err))
      .finally(() => setLoading(false));
  }, []);

  const cities = useMemo(() => {
    const set = new Set(hospitals.map((h) => h.city));
    return ["All", ...Array.from(set).sort()];
  }, [hospitals]);

  const filteredHospitals = useMemo(() => {
    return hospitals.filter((h) => {
      const matchCity = selectedCity === "All" || h.city.toLowerCase() === selectedCity.toLowerCase();
      const matchSearch =
        h.name.toLowerCase().includes(search.toLowerCase()) ||
        h.city.toLowerCase().includes(search.toLowerCase()) ||
        h.specialties.some((s) => s.toLowerCase().includes(search.toLowerCase()));
      return matchCity && matchSearch;
    });
  }, [hospitals, selectedCity, search]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-teal-50/20 pb-20">
      {/* Hero Header */}
      <section className="bg-white border-b border-slate-200/80 shadow-sm pt-12 pb-14">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-800 px-4 py-1.5 rounded-full text-xs font-bold mb-4">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Uttarakhand Digital Health Mission
              </div>
              <h1 className="text-4xl md:text-5xl font-black text-slate-900 tracking-tight leading-tight">
                Book Hospital OPD & <span className="text-emerald-600">Specialist Visits</span>
              </h1>
              <p className="text-slate-600 text-lg mt-3">
                Skip hospital queues. Book confirmed OPD appointments, choose your specialist doctor, and manage your health records online.
              </p>
            </div>

            {/* Quick Actions for logged in user */}
            <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
              <Link href="/appointments/hospitals">
                <Button className="w-full h-13 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-lg shadow-emerald-200">
                  <Calendar className="h-5 w-5 mr-2" />
                  Select Hospital & Book OPD
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </Link>
              {session?.user && (
                <Link href="/dashboard">
                  <Button variant="outline" className="w-full h-13 px-6 rounded-2xl border-2 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 font-bold">
                    <LayoutDashboard className="h-5 w-5 mr-2" />
                    My Citizen Dashboard
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Quick Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10">
            <div className="bg-emerald-50/70 border border-emerald-100 p-5 rounded-2xl flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Real-time Slot Booking</h4>
                <p className="text-xs text-slate-600 mt-0.5">30-min time slots guaranteed with digital tokens.</p>
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-100 p-5 rounded-2xl flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Video className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Tele-Consultation Mode</h4>
                <p className="text-xs text-slate-600 mt-0.5">Option to connect remotely via HD video call.</p>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-100 p-5 rounded-2xl flex items-start gap-3.5">
              <div className="h-10 w-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">Pay at Counter or Online</h4>
                <p className="text-xs text-slate-600 mt-0.5">Free Govt. OPD or secure online UPI checkout.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Hospital Directory */}
      <section className="container mx-auto px-4 max-w-6xl py-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">
              Select a <span className="text-emerald-600">Hospital / Facility</span>
            </h2>
            <p className="text-slate-500 text-sm mt-0.5">Showing verified hospitals available for instant appointment scheduling</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search hospital or specialty..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 rounded-2xl border-slate-200 bg-white"
              />
            </div>

            {/* City Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {cities.slice(0, 5).map((city) => (
                <button
                  key={city}
                  onClick={() => setSelectedCity(city)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedCity === city
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-white text-slate-600 border border-slate-200 hover:border-emerald-300"
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Hospital Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-64 rounded-3xl bg-white border border-slate-200 p-6 animate-pulse" />
            ))}
          </div>
        ) : filteredHospitals.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-300 p-8">
            <Building2 className="h-12 w-12 text-slate-400 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-800">No hospitals found</h3>
            <p className="text-slate-500 text-sm mt-1">Try clearing your search query or choosing another district.</p>
            <Button onClick={() => { setSearch(""); setSelectedCity("All"); }} className="mt-4 bg-emerald-600 text-white rounded-xl">
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredHospitals.map((hospital) => (
              <motion.div
                key={hospital.id}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm hover:shadow-md flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold text-xs">
                      Govt. Verified
                    </Badge>
                    {hospital.emergencyServices && (
                      <Badge variant="outline" className="text-rose-600 border-rose-200 bg-rose-50 text-[10px]">
                        24/7 Emergency
                      </Badge>
                    )}
                  </div>

                  <h3 className="text-xl font-bold text-slate-900 leading-snug mb-2">{hospital.name}</h3>

                  <div className="flex items-start gap-2 text-slate-500 text-xs mb-4">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{hospital.address}, {hospital.city}</span>
                  </div>

                  {hospital.specialties && hospital.specialties.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-5">
                      {hospital.specialties.slice(0, 3).map((spec, idx) => (
                        <span key={idx} className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-lg text-[11px] font-medium">
                          {spec.split(" - ")[0]}
                        </span>
                      ))}
                      {hospital.specialties.length > 3 && (
                        <span className="text-slate-400 text-[11px] font-medium self-center">
                          +{hospital.specialties.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                  <Link href={`/appointments/hospitals/${hospital.id}/departments`} className="flex-1">
                    <Button className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm h-11">
                      <Calendar className="h-4 w-4 mr-1.5" />
                      Book OPD
                    </Button>
                  </Link>
                  {hospital.phone && (
                    <a href={`tel:${hospital.phone}`} title="Call Hospital">
                      <Button variant="outline" size="icon" className="h-11 w-11 rounded-2xl border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700">
                        <Phone className="h-4 w-4" />
                      </Button>
                    </a>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
