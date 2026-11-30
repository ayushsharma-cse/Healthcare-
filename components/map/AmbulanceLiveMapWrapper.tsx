"use client";

import dynamic from "next/dynamic";
import React from "react";
import { Loader2 } from "lucide-react";

const AmbulanceLiveMapInternal = dynamic(() => import("./AmbulanceLiveMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[400px] sm:h-[480px] rounded-3xl bg-slate-100 flex flex-col items-center justify-center gap-3 text-slate-500 border border-slate-200">
      <Loader2 className="h-8 w-8 animate-spin text-rose-600" />
      <p className="text-sm font-medium">Connecting to GPS & live ambulance radar...</p>
    </div>
  ),
});

interface AmbulanceLiveMapWrapperProps {
  pickupLocation: { lat: number; lng: number; address?: string };
  ambulanceLocation?: { lat: number; lng: number; driverName?: string; plate?: string } | null;
  hospitalLocation?: { lat: number; lng: number; name?: string } | null;
}

export default function AmbulanceLiveMapWrapper(props: AmbulanceLiveMapWrapperProps) {
  return <AmbulanceLiveMapInternal {...props} />;
}
