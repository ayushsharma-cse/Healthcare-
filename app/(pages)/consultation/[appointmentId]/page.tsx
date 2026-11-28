"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Loader2, Video, Clock, Stethoscope, Building, AlertCircle, ArrowLeft, FlaskConical } from "lucide-react";

const VideoCall = dynamic(() => import("@/components/videocalling"), { ssr: false });

interface AppointmentDetails {
  id: string;
  startTime: string;
  endTime: string;
  hospitalName: string;
  serviceName: string;
  doctorName: string;
  doctorSpecialty: string;
  patientName: string;
  opensAt: string;
  closesAt: string;
}

interface TokenResponse {
  serverUrl: string;
  token: string;
  roomId: string;
  userId: string;
  userName: string;
  role: "DOCTOR" | "PATIENT";
  appointment: AppointmentDetails;
}

type State =
  | { kind: "loading" }
  | { kind: "demo-form" }
  | { kind: "ready"; data: TokenResponse }
  | { kind: "in-call"; data: TokenResponse }
  | { kind: "left"; data: TokenResponse }
  | { kind: "error"; code: string; message: string; appointment?: AppointmentDetails };

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

export default function ConsultationRoomPage({ params }: { params: { appointmentId: string } }) {
  const router = useRouter();
  const { status } = useSession();
  const isDemo = params.appointmentId === "demo";
  const [state, setState] = useState<State>(isDemo ? { kind: "demo-form" } : { kind: "loading" });
  const [demoName, setDemoName] = useState("");
  const [demoRole, setDemoRole] = useState<"PATIENT" | "DOCTOR">("PATIENT");
  const [callWarning, setCallWarning] = useState<string | null>(null);

  const fetchToken = useCallback(async () => {
    setState({ kind: "loading" });
    try {
      const query = isDemo ? `?name=${encodeURIComponent(demoName)}&role=${demoRole}` : "";
      const res = await fetch(`/api/consultation/${params.appointmentId}/token${query}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setState({ kind: "error", code: data.code || "ERROR", message: data.message || "Could not open the consultation.", appointment: data.appointment });
        return;
      }
      setState({ kind: "ready", data });
    } catch {
      setState({ kind: "error", code: "NETWORK", message: "Network error. Check your connection and try again." });
    }
  }, [params.appointmentId, isDemo, demoName, demoRole]);

  useEffect(() => {
    if (isDemo) return;
    if (status === "unauthenticated") {
      router.push(`/login?callbackUrl=${encodeURIComponent(`/consultation/${params.appointmentId}`)}`);
    } else if (status === "authenticated") {
      fetchToken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, isDemo, params.appointmentId]);

  // While waiting for the room to open, re-check automatically every 30 seconds.
  useEffect(() => {
    if (state.kind !== "error" || state.code !== "TOO_EARLY") return;
    const t = setInterval(fetchToken, 30_000);
    return () => clearInterval(t);
  }, [state, fetchToken]);

  if (state.kind === "in-call") {
    const { data } = state;
    return (
      <div className="flex flex-col h-screen w-screen bg-slate-900">
        <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-emerald-700 text-white">
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-semibold truncate">
              {data.role === "DOCTOR" ? `Consultation with ${data.appointment.patientName}` : `Consultation with ${data.appointment.doctorName}`}
            </h1>
            <p className="text-xs opacity-80 truncate">{data.appointment.serviceName} · {data.appointment.hospitalName}</p>
          </div>
          <span className="text-xs sm:text-sm opacity-90 whitespace-nowrap ml-3">
            {isDemo ? "Demo mode" : `${fmtTime(data.appointment.startTime)} – ${fmtTime(data.appointment.endTime)}`}
          </span>
        </header>
        {callWarning && (
          <div className="bg-amber-100 text-amber-900 text-sm px-4 py-2 flex justify-between gap-3">
            <span>{callWarning}</span>
            <button className="font-semibold" onClick={() => setCallWarning(null)}>Dismiss</button>
          </div>
        )}
        <div className="flex-1 min-h-0">
          <VideoCall
            serverUrl={data.serverUrl}
            token={data.token}
            onLeave={() => setState({ kind: "left", data })}
            onError={setCallWarning}
            onConnectFailed={() =>
              setState({
                kind: "error",
                code: "CONNECT_FAILED",
                message: "Could not connect to the video server.",
                appointment: isDemo ? undefined : data.appointment,
              })
            }
          />
        </div>
      </div>
    );
  }

  const backHref =
    (state.kind === "ready" || state.kind === "left") && state.data.role === "DOCTOR" ? "/doctor/workspace" : "/dashboard";

  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-50 p-4">
      <div className="bg-white shadow-xl rounded-2xl p-6 sm:p-8 w-full max-w-md border border-emerald-100">
        {state.kind === "loading" && (
          <div className="flex flex-col items-center py-10 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mb-3" />
            <p>Preparing your consultation room…</p>
          </div>
        )}

        {state.kind === "demo-form" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchToken();
            }}
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="h-12 w-12 rounded-xl bg-amber-500 text-white flex items-center justify-center">
                <FlaskConical className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Demo Video Consultation</h1>
                <p className="text-sm text-slate-500">Try the call without logging in. Open this page in two windows.</p>
              </div>
            </div>

            <label className="block text-sm font-medium text-slate-700 mb-1">Your name</label>
            <input
              value={demoName}
              onChange={(e) => setDemoName(e.target.value)}
              placeholder={demoRole === "DOCTOR" ? "Dr. Sharma" : "Asha"}
              maxLength={40}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none mb-4"
            />

            <label className="block text-sm font-medium text-slate-700 mb-1">Join as</label>
            <div className="grid grid-cols-2 gap-3 mb-6">
              {(["PATIENT", "DOCTOR"] as const).map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setDemoRole(r)}
                  className={`py-2.5 rounded-lg border-2 font-medium ${demoRole === r ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"}`}
                >
                  {r === "PATIENT" ? "Patient" : "Doctor"}
                </button>
              ))}
            </div>

            <Button type="submit" className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-base font-semibold">
              Continue
            </Button>
          </form>
        )}

        {(state.kind === "ready" || state.kind === "left") && (
          <>
            <div className="flex items-center gap-3 mb-6">
              <div className="h-12 w-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <Video className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Video Consultation</h1>
                <p className="text-sm text-slate-500">
                  {isDemo ? `Demo · joining as ${state.data.userName}` : fmtDate(state.data.appointment.startTime)}
                </p>
              </div>
            </div>

            <AppointmentSummary a={state.data.appointment} role={state.data.role} />

            {state.kind === "left" ? (
              <>
                <p className="text-sm text-slate-600 mb-4 text-center">You left the call.</p>
                <div className="flex gap-3">
                  <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={fetchToken}>Rejoin</Button>
                  <Link href={isDemo ? "/consultation" : backHref} className="flex-1">
                    <Button variant="outline" className="w-full">Done</Button>
                  </Link>
                </div>
              </>
            ) : (
              <>
                <Button
                  className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-base font-semibold"
                  onClick={() => {
                    setCallWarning(null);
                    setState({ kind: "in-call", data: state.data });
                  }}
                >
                  Join Call
                </Button>
                <p className="text-xs text-slate-500 mt-3 text-center">
                  Your browser will ask for camera and microphone access.
                </p>
              </>
            )}
          </>
        )}

        {state.kind === "error" && (
          <>
            <div className="flex flex-col items-center text-center mb-6">
              <div className={`h-12 w-12 rounded-full flex items-center justify-center mb-3 ${state.code === "TOO_EARLY" ? "bg-amber-100 text-amber-600" : "bg-red-100 text-red-600"}`}>
                {state.code === "TOO_EARLY" ? <Clock className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
              </div>
              <h1 className="text-lg font-bold text-slate-900">{state.message}</h1>
              {state.code === "TOO_EARLY" && state.appointment && (
                <p className="text-sm text-slate-600 mt-2">
                  The room opens at <strong>{fmtTime(state.appointment.opensAt)}</strong> on {fmtDate(state.appointment.opensAt)}.
                  This page will refresh automatically.
                </p>
              )}
              {state.code === "CONNECT_FAILED" && (
                <p className="text-sm text-slate-600 mt-2">
                  {isDemo
                    ? "The LiveKit server isn't reachable. For local testing, start it with \"livekit-server --dev\" and try again."
                    : "Please check your internet connection and try again. If it keeps failing, contact the hospital."}
                </p>
              )}
            </div>
            {state.appointment && <AppointmentSummary a={state.appointment} />}
            <div className="flex gap-3">
              {["TOO_EARLY", "NETWORK", "SERVER_ERROR", "CONNECT_FAILED"].includes(state.code) ? (
                <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={fetchToken}>Try again</Button>
              ) : null}
              <Link href={isDemo ? "/consultation" : "/dashboard"} className="flex-1">
                <Button variant="outline" className="w-full"><ArrowLeft className="h-4 w-4 mr-2" />Back</Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AppointmentSummary({ a, role }: { a: AppointmentDetails; role?: "DOCTOR" | "PATIENT" }) {
  return (
    <div className="bg-slate-50 rounded-xl p-4 mb-6 space-y-2 text-sm">
      <p className="flex items-center gap-2 text-slate-700">
        <Stethoscope className="h-4 w-4 text-emerald-600 shrink-0" />
        {role === "DOCTOR" ? <>Patient: <strong>{a.patientName}</strong></> : <><strong>{a.doctorName}</strong> · {a.doctorSpecialty}</>}
      </p>
      <p className="flex items-center gap-2 text-slate-700">
        <Building className="h-4 w-4 text-emerald-600 shrink-0" />
        {a.serviceName} · {a.hospitalName}
      </p>
      <p className="flex items-center gap-2 text-slate-700">
        <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
        {fmtTime(a.startTime)} – {fmtTime(a.endTime)}
      </p>
    </div>
  );
}
