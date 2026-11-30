"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function ConsultationRoomPage({ params }: { params: { id: string } }) {
  const router = useRouter();

  useEffect(() => {
    if (params.id) {
      router.replace(`/consultation?roomID=${params.id}`);
    }
  }, [params.id, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        <p className="text-slate-600 font-semibold">Connecting to consultation room...</p>
      </div>
    </div>
  );
}
