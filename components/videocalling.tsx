"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Video,
  PhoneOff,
  Copy,
  Check,
  MessageCircle,
  Shield,
  Stethoscope,
  User,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const ConsultationInner: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  const roomFromUrl = searchParams.get("roomID") || "";
  const [meetingId, setMeetingId] = useState(roomFromUrl);
  const [isJoined, setIsJoined] = useState(!!roomFromUrl);

  // User identity
  const userRole = (session?.user as any)?.role;
  const defaultName = session?.user?.name
    ? userRole === "DOCTOR"
      ? `Dr. ${session.user.name}`
      : session.user.name
    : "";

  const [displayName, setDisplayName] = useState(defaultName);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"join" | "create">("join");

  useEffect(() => {
    if (defaultName && !displayName) {
      setDisplayName(defaultName);
    }
  }, [defaultName, displayName]);

  useEffect(() => {
    if (roomFromUrl) {
      setMeetingId(roomFromUrl);
      setIsJoined(true);
    }
  }, [roomFromUrl]);

  // Generate instant clean room code
  const generateInstantRoom = () => {
    const randomCode = `DOC-${Math.floor(1000 + Math.random() * 9000)}`;
    setMeetingId(randomCode);
    setActiveTab("create");
  };

  const getShareUrl = () => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/consultation?roomID=${meetingId.trim()}`;
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getShareUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Safe sanitized room string for WebRTC bridge
  const sanitizedRoom = (meetingId.trim() || "general_opd").replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );

  const activeUserName =
    displayName.trim() ||
    (session?.user?.name
      ? userRole === "DOCTOR"
        ? `Dr. ${session.user.name}`
        : session.user.name
      : `Patient_${Math.floor(1000 + Math.random() * 9000)}`);

  const handleLeave = () => {
    setIsJoined(false);
    if (userRole === "DOCTOR") {
      router.push("/doctor/workspace");
    } else {
      router.push("/dashboard");
    }
  };

  // LOBBY VIEW (Before entering room)
  if (!isJoined) {
    const shareUrl = getShareUrl();
    const whatsappMessage = encodeURIComponent(
      `Hello, your doctor is ready for your video consultation. Click this secure link to join the video room:\n${shareUrl}`
    );

    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 flex items-center justify-center p-4">
        <div className="bg-white shadow-2xl rounded-3xl p-6 sm:p-10 w-full max-w-lg border border-emerald-100">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Video className="w-7 h-7" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Telehealth Video Consultation
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Encrypted, browser-to-browser HD video consultation • 100% Free
            </p>
          </div>

          {/* Tab Selector */}
          <div className="flex bg-slate-100 p-1 rounded-2xl mb-6">
            <button
              onClick={() => setActiveTab("join")}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                activeTab === "join"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Join Consultation Room
            </button>
            <button
              onClick={() => {
                if (!meetingId) generateInstantRoom();
                setActiveTab("create");
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                activeTab === "create"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Instant Room / Share Link
            </button>
          </div>

          {/* Form Content */}
          <div className="space-y-4">
            {/* Display Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Display Name *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="e.g. Dr. Rajesh or Rahul Verma"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>

            {/* Room ID Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Consultation Room ID *
                </label>
                <button
                  type="button"
                  onClick={generateInstantRoom}
                  className="text-[11px] text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  Generate New ID
                </button>
              </div>
              <input
                type="text"
                placeholder="e.g. DOC-4821 or Appointment ID"
                value={meetingId}
                onChange={(e) => setMeetingId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold tracking-wide uppercase focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
              />
            </div>

            {/* If in "Create" mode, show WhatsApp share and Copy Link */}
            {activeTab === "create" && meetingId && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-3">
                <span className="text-xs font-bold text-emerald-900 block">
                  Share this consultation room with patient:
                </span>

                <div className="flex gap-2">
                  <a
                    href={`https://wa.me/?text=${whatsappMessage}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs py-2.5 px-3 rounded-xl shadow-sm transition-all"
                  >
                    <MessageCircle className="w-4 h-4 fill-white" />
                    Share on WhatsApp
                  </a>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={copyToClipboard}
                    className="flex-1 text-xs font-semibold rounded-xl border-emerald-300 hover:bg-emerald-100"
                  >
                    {copied ? (
                      <span className="flex items-center gap-1 text-emerald-700">
                        <Check className="w-3.5 h-3.5" />
                        Copied Link!
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-slate-700">
                        <Copy className="w-3.5 h-3.5" />
                        Copy Link
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Enter Call Button */}
            <Button
              onClick={() => {
                if (meetingId.trim()) setIsJoined(true);
              }}
              disabled={!meetingId.trim()}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-full shadow-lg shadow-emerald-600/20 mt-2"
            >
              Enter Video Consultation Room
            </Button>
          </div>

          {/* Highlights */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              HD Video & Screen Share
            </span>
            <span className="flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-slate-400" />
              End-to-End Encrypted
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE IN-CALL VIEW (UNIVERSAL WEBRTC ENGINE)
  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-white flex items-center gap-2">
              Telehealth Consultation
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">
                HD WebRTC
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">
              Room: <span className="font-mono text-slate-200">{meetingId}</span> • You:{" "}
              <span className="font-medium text-emerald-400">{activeUserName}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Copy invite link in-call */}
          <button
            onClick={copyToClipboard}
            className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-full transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? "Link Copied" : "Copy Invite Link"}
          </button>

          <Button
            onClick={handleLeave}
            className="bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-bold px-4 py-1.5 shadow"
          >
            <PhoneOff className="w-3.5 h-3.5 mr-1.5" />
            Leave Consultation
          </Button>
        </div>
      </header>

      {/* WEBRTC HD VIDEO CALL CONTAINER */}
      <div className="flex-1 w-full h-full bg-black relative">
        <iframe
          src={`https://p2p.mirotalk.com/join?room=HealthCare_${sanitizedRoom}&name=${encodeURIComponent(
            activeUserName
          )}&audio=1&video=1&screen=1&chat=1&notify=0`}
          allow="camera; microphone; speaker-selection; display-capture; fullscreen; clipboard-read; clipboard-write; web-share; autoplay; picture-in-picture; screen-wake-lock"
          allowFullScreen={true}
          className="w-full h-full border-none"
          title="Telehealth Video Consultation Room"
        />
      </div>
    </div>
  );
};

export default function VideoConsultationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300 text-sm">
          Loading video consultation room...
        </div>
      }
    >
      <ConsultationInner />
    </Suspense>
  );
}
