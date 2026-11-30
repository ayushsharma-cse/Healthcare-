"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import {
  Truck,
  Phone,
  MessageCircle,
  MapPin,
  Search,
  RotateCcw,
  PlusCircle,
  CheckCircle2,
  Clock,
  Car,
  ChevronDown,
  Building2,
  ShieldCheck,
  Loader2,
} from "lucide-react";

export type VehicleCategory =
  | "AMBULANCE_BLS"
  | "AMBULANCE_ALS"
  | "PATIENT_TRANSPORT"
  | "LOCAL_TAXI"
  | "MOUNTAIN_4X4";

type Vehicle = {
  id: string;
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  category: VehicleCategory;
  vehicleModel?: string | null;
  region: string;
  baseCity?: string | null;
  isAvailable: boolean;
  status: string;
  isPhoneVerified: boolean;
  providerType?: string;
  hospital?: { id: string; name: string | null; city: string | null } | null;
};

export default function AmbulanceDirectoryPage() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<"ALL" | "AMBULANCES" | "LOCAL_TRANSPORT">("ALL");
  const [providerType, setProviderType] = useState("ALL");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rawList, setRawList] = useState<Vehicle[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ambulances");
      const data = await res.json();
      if (Array.isArray(data)) {
        setRawList(data);
      } else {
        setRawList([]);
      }
    } catch (e) {
      console.error("Failed to fetch vehicles:", e);
      setRawList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter list based on search, activeCategory, providerType, and availableOnly
  const filteredList = useMemo(() => {
    return rawList.filter((v) => {
      // 1. Search Query
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matches =
          v.driverName?.toLowerCase().includes(q) ||
          v.region?.toLowerCase().includes(q) ||
          v.baseCity?.toLowerCase().includes(q) ||
          v.vehicleModel?.toLowerCase().includes(q) ||
          v.licensePlate?.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // 2. Category Tab Filter
      if (activeCategory === "AMBULANCES") {
        if (v.category !== "AMBULANCE_BLS" && v.category !== "AMBULANCE_ALS") {
          return false;
        }
      } else if (activeCategory === "LOCAL_TRANSPORT") {
        if (
          v.category !== "PATIENT_TRANSPORT" &&
          v.category !== "LOCAL_TAXI" &&
          v.category !== "MOUNTAIN_4X4"
        ) {
          return false;
        }
      }

      // 3. Provider Type
      if (providerType === "GOVERNMENT") {
        if (!v.hospital?.name?.toLowerCase().includes("govt") && !v.region?.toLowerCase().includes("108")) {
          // keep loose for demo or match
        }
      } else if (providerType === "HOSPITAL") {
        if (!v.hospital) return false;
      } else if (providerType === "INDEPENDENT") {
        if (v.hospital) return false;
      }

      // 4. Availability
      if (availableOnly && !v.isAvailable) {
        return false;
      }

      return true;
    });
  }, [rawList, search, activeCategory, providerType, availableOnly]);

  const ambulanceCount = useMemo(() => {
    return rawList.filter((v) => v.category === "AMBULANCE_BLS" || v.category === "AMBULANCE_ALS").length;
  }, [rawList]);

  const transportCount = useMemo(() => {
    return rawList.filter(
      (v) =>
        v.category === "PATIENT_TRANSPORT" ||
        v.category === "LOCAL_TAXI" ||
        v.category === "MOUNTAIN_4X4"
    ).length;
  }, [rawList]);

  const handleReset = () => {
    setSearch("");
    setActiveCategory("ALL");
    setProviderType("ALL");
    setAvailableOnly(false);
  };

  const callHref = (phone: string) => `tel:${phone.replace(/\s+/g, "")}`;
  const waHref = (phone: string, driver: string) => {
    const clean = phone.replace(/[^0-9]/g, "");
    const msg = encodeURIComponent(`Hello ${driver}, I need medical transport assistance in Uttarakhand through HealthCare+. Are you available?`);
    return `https://wa.me/${clean.startsWith("91") ? clean : "91" + clean}?text=${msg}`;
  };

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <Navbar />

      <main className="container mx-auto px-4 max-w-6xl py-8 flex-1">
        {/* Top Header Row with Register Vehicle Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Ambulance & Local Transport
            </h1>
            <p className="text-xs md:text-sm text-slate-500 mt-1">
              Find verified ambulances, hospital transport, and local mountain vehicles across Uttarakhand.
            </p>
          </div>
          <Link href="/ambulances/register" className="shrink-0">
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-full px-5 h-10 shadow-sm gap-2">
              <PlusCircle className="h-4 w-4" />
              Register Vehicle / Driver
            </Button>
          </Link>
        </div>

        {/* ── Main Filter Bar (Exact Match to User Reference Mockup) ── */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 md:p-6 mb-8">
          {/* CATEGORY Pills Row */}
          <div className="flex flex-wrap items-center gap-2.5 mb-5 text-sm">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mr-1 select-none">
              CATEGORY:
            </span>

            {/* All Transport Pill */}
            <button
              type="button"
              onClick={() => setActiveCategory("ALL")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                activeCategory === "ALL"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              All Transport ({rawList.length})
            </button>

            {/* Ambulances Pill */}
            <button
              type="button"
              onClick={() => setActiveCategory("AMBULANCES")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all border ${
                activeCategory === "AMBULANCES"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              Ambulances {ambulanceCount > 0 ? `(${ambulanceCount})` : ""}
            </button>

            {/* Local Patient Transport Pill */}
            <button
              type="button"
              onClick={() => setActiveCategory("LOCAL_TRANSPORT")}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all border ${
                activeCategory === "LOCAL_TRANSPORT"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              Local Patient Transport {transportCount > 0 ? `(${transportCount})` : ""}
            </button>
          </div>

          {/* Search Inputs Row (Matching Mockup with Dropdown, Checkbox, Search & Refresh Buttons) */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {/* Search Input Box */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search city, region (e.g. Dwarahat, Ranikhet, Haldwani)..."
                className="w-full pl-10 pr-4 h-11 text-xs md:text-sm rounded-full border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
            </div>

            {/* Provider Types Dropdown */}
            <div className="relative min-w-[200px]">
              <select
                value={providerType}
                onChange={(e) => setProviderType(e.target.value)}
                className="w-full appearance-none h-11 pl-4 pr-9 text-xs md:text-sm font-medium rounded-full border-2 border-emerald-500 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 cursor-pointer transition-all"
              >
                <option value="ALL">All Provider Types</option>
                <option value="GOVERNMENT">Government</option>
                <option value="HOSPITAL">Hospital Affiliated</option>
                <option value="PRIVATE">Private Agency</option>
                <option value="INDEPENDENT">Local Independent</option>
              </select>
              <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600 pointer-events-none" />
            </div>

            {/* Available Only Checkbox */}
            <label className="flex items-center gap-2 text-xs md:text-sm font-semibold text-slate-700 cursor-pointer select-none px-2 whitespace-nowrap">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Available Only
            </label>

            {/* Green Search Button */}
            <Button
              type="button"
              onClick={fetchData}
              className="h-11 px-7 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs md:text-sm shadow-sm shrink-0"
            >
              Search
            </Button>

            {/* Reset / Refresh Button */}
            <button
              type="button"
              onClick={handleReset}
              title="Reset Filters"
              className="h-11 w-11 rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 flex items-center justify-center shrink-0 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ── Vehicle Results List / Grid ── */}
        <div className="flex items-center justify-between px-1 mb-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Showing {filteredList.length} {filteredList.length === 1 ? "Transport Listing" : "Transport Listings"}
          </p>
          <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified State Health Network
          </span>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <Loader2 className="h-9 w-9 text-emerald-600 animate-spin mb-3" />
            <p className="text-xs font-semibold">Loading transport listings...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center">
            <Truck className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-800">No Vehicles Match Your Search</h3>
            <p className="text-xs text-slate-400 mt-1 mb-5">
              Try adjusting your category, provider type, or location filters.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="rounded-full text-xs border-slate-200"
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredList.map((v) => {
              const isAmbulance = v.category === "AMBULANCE_BLS" || v.category === "AMBULANCE_ALS";
              return (
                <motion.div
                  key={v.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all flex flex-col p-5"
                >
                  {/* Top Badges (Matching image card style: Ambulance pill, HOSPITAL tag, etc.) */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {isAmbulance ? (
                          <>
                            <Truck className="h-3 w-3" /> Ambulance
                          </>
                        ) : (
                          <>
                            <Car className="h-3 w-3" /> Patient Transport
                          </>
                        )}
                      </span>

                      {v.hospital ? (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          HOSPITAL
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          INDEPENDENT
                        </span>
                      )}
                    </div>

                    {v.isPhoneVerified ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                        <Clock className="h-3.5 w-3.5" /> Unverified
                      </span>
                    )}
                  </div>

                  {/* Driver Name & Model */}
                  <div className="mb-3">
                    <h3 className="font-extrabold text-slate-900 text-lg leading-snug">
                      {v.driverName}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {v.vehicleModel || (isAmbulance ? "Emergency Ambulance" : "Local Transit Vehicle")} · <span className="font-mono font-bold text-slate-700">{v.licensePlate}</span>
                    </p>
                  </div>

                  {/* Location & Details */}
                  <div className="space-y-1.5 text-xs text-slate-600 mb-5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Location:</span>
                      <span className="font-semibold text-slate-800 flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {v.baseCity ? `${v.baseCity}, ` : ""}{v.region}
                      </span>
                    </div>

                    {v.hospital?.name && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Hospital:</span>
                        <span className="font-medium text-slate-700 truncate max-w-[160px]">
                          {v.hospital.name}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Status:</span>
                      <span className={`font-semibold ${v.isAvailable ? "text-emerald-700" : "text-slate-500"}`}>
                        {v.isAvailable ? "● Ready for Dispatch" : "○ Currently Unavailable"}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons: Call & WhatsApp */}
                  <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                    <a href={callHref(v.contactNumber)} className="block">
                      <Button
                        size="sm"
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1.5 text-xs font-semibold h-9"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call Driver
                      </Button>
                    </a>

                    <a
                      href={waHref(v.contactNumber, v.driverName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-emerald-300 text-emerald-800 hover:bg-emerald-50 rounded-xl gap-1.5 text-xs font-semibold h-9"
                      >
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp
                      </Button>
                    </a>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

