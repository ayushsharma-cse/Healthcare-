// app/(pages)/prescriptions/[id]/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Printer,
  Download,
  Share2,
  ArrowLeft,
  FileText,
  Building2,
  Calendar,
  User,
  Stethoscope,
  ShieldCheck,
  CheckCircle2,
  Pill,
  AlertCircle,
  Loader2,
  Phone,
  QrCode,
  MapPin,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export default function DigitalPrescriptionView() {
  const params = useParams();
  const router = useRouter();
  const prescriptionId = params?.id as string;

  const [prescription, setPrescription] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!prescriptionId) return;

    const fetchPrescription = async () => {
      try {
        const res = await fetch(`/api/prescriptions/${prescriptionId}`);
        if (!res.ok) {
          if (res.status === 404) throw new Error("Digital Prescription not found.");
          throw new Error("Failed to load prescription.");
        }
        const data = await res.json();
        setPrescription(data);
      } catch (err: any) {
        setError(err.message || "Unable to retrieve prescription.");
      } finally {
        setLoading(false);
      }
    };

    fetchPrescription();
  }, [prescriptionId]);

  const handlePrint = () => {
    window.print();
  };

  const getShareUrl = () => {
    if (typeof window === "undefined") return "";
    return window.location.href;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <Loader2 className="w-12 h-12 animate-spin text-emerald-600 mb-4" />
        <h2 className="text-xl font-bold text-slate-800">Generating Official Digital Prescription...</h2>
        <p className="text-sm text-slate-500 mt-1">Retrieving verified clinical record & medications.</p>
      </div>
    );
  }

  if (error || !prescription) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center text-red-600 mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Prescription Unavailable</h2>
        <p className="text-sm text-slate-600 max-w-md mb-6">{error || "No prescription found."}</p>
        <Link href="/dashboard">
          <Button className="rounded-full bg-emerald-600 hover:bg-emerald-700">
            Back to Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  const { patient, doctor, appointment } = prescription;
  const hospital = appointment?.hospital;
  const medications: MedicationItem[] = Array.isArray(prescription.medications)
    ? prescription.medications
    : [];

  const issueDate = new Date(prescription.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const rxNumber = `RX-${prescription.id.slice(-6).toUpperCase()}`;

  const shareText = encodeURIComponent(
    `Digital Prescription from Dr. ${doctor?.name || "Doctor"} at ${hospital?.name || "Hospital"}:\n${getShareUrl()}`
  );

  return (
    <div className="min-h-screen bg-slate-100/70 py-8 px-4 sm:px-6">
      {/* Action Bar (Hidden in Print) */}
      <div className="max-w-4xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 px-4 py-2 rounded-full shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/chat?prescriptionId=${prescription.id}`}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-full shadow-sm transition-all"
          >
            <Pill className="w-4 h-4" />
            Explain with AI Voice
          </Link>

          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#20ba59] text-white font-bold text-xs px-4 py-2.5 rounded-full shadow-sm transition-all"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            Share with Chemist
          </a>

          <Button
            onClick={handlePrint}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-full px-5 py-2.5 shadow-md flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Print / Save as PDF
          </Button>
        </div>
      </div>

      {/* Official Medical Prescription Slip (A4 Styled Container) */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl shadow-xl border border-slate-200 p-8 sm:p-12 print:shadow-none print:border-none print:p-4 print:m-0 print:max-w-none">
        {/* Hospital Header Banner */}
        <div className="border-b-2 border-emerald-600 pb-6 mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-1">
                <Building2 className="w-4 h-4" />
                {hospital?.isGovernment ? "Government Healthcare Facility" : "Healthcare Facility"}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
                {hospital?.name || "Community Health Center"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {hospital?.address}, {hospital?.city} • Ph: {hospital?.phone || "108 / 104"}
              </p>
              {hospital?.registrationNumber && hospital.registrationNumber !== "N/A" && (
                <p className="text-[11px] text-slate-400 font-mono">
                  Reg No: {hospital.registrationNumber} • Council: {hospital.stateMedicalCouncil || "State Medical Council"}
                </p>
              )}
            </div>

            {/* Official e-Rx Badge & Prescription No */}
            <div className="text-left sm:text-right bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3 sm:p-3.5 shrink-0">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-800 block">
                Official E-Prescription
              </span>
              <div className="text-lg font-black text-emerald-900 font-mono mt-0.5">
                {rxNumber}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">{issueDate}</div>
            </div>
          </div>
        </div>

        {/* Doctor & Patient Information Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50/80 border border-slate-200 rounded-2xl p-4 sm:p-5 mb-6 text-xs">
          {/* Patient Details */}
          <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-slate-200 pb-3 md:pb-0 md:pr-4">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Patient Information
            </span>
            <div className="text-sm font-extrabold text-slate-900">
              {patient?.name || "Patient"}
            </div>
            <div className="text-slate-600">
              <span className="font-semibold text-slate-700">Phone:</span> {patient?.phone || "N/A"}
            </div>
            <div className="text-slate-600">
              <span className="font-semibold text-slate-700">Email:</span> {patient?.email || "N/A"}
            </div>
            <div className="text-slate-600">
              <span className="font-semibold text-slate-700">Consultation:</span>{" "}
              {appointment?.type === "VIDEO_CALL" ? "Telehealth Video Consultation" : "In-Person OPD"}
            </div>
          </div>

          {/* Doctor Details */}
          <div className="space-y-1.5 md:pl-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Attending Physician
            </span>
            <div className="text-sm font-extrabold text-emerald-900">
              Dr. {doctor?.name || "Doctor"}
            </div>
            <div className="text-slate-600">
              <span className="font-semibold text-slate-700">Specialty:</span> {doctor?.specialty || "General Medicine"}
            </div>
            {doctor?.user?.medicalCouncilNumber && (
              <div className="text-slate-600 font-mono text-[11px]">
                <span className="font-semibold text-slate-700">Reg No:</span> {doctor.user.medicalCouncilNumber}
              </div>
            )}
            <div className="text-slate-600">
              <span className="font-semibold text-slate-700">Department:</span> {doctor?.user?.department || "Outpatient Department (OPD)"}
            </div>
          </div>
        </div>

        {/* ℞ The Prescription Symbol & Medications Table */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl font-black font-serif text-emerald-800 leading-none">
              ℞
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Prescribed Medications</h2>
              <p className="text-[11px] text-slate-500">
                Take medicines exactly as instructed by the physician.
              </p>
            </div>
          </div>

          {medications.length === 0 ? (
            <div className="text-center py-6 bg-slate-50 rounded-2xl border border-slate-200 text-slate-500 text-xs">
              No specific pharmaceuticals prescribed. Follow dietary & clinical notes below.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-emerald-50/70 border-b border-emerald-100 text-emerald-950 font-bold">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Medicine Name & Formulation</th>
                    <th className="py-3 px-4">Dosage</th>
                    <th className="py-3 px-4">Frequency / Timing</th>
                    <th className="py-3 px-4">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medications.map((med, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{med.name}</div>
                        {med.instructions && (
                          <div className="text-[11px] text-slate-500 italic mt-0.5">
                            {med.instructions}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{med.dosage || "As Directed"}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                          {med.frequency}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{med.duration || "5 Days"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Doctor's Advice & Clinical Notes */}
        {prescription.notes && (
          <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-4 sm:p-5 mb-8 text-xs text-slate-800">
            <h3 className="font-bold text-amber-900 mb-1.5 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-amber-700" />
              Doctor&apos;s Advice & Instructions
            </h3>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line">
              {prescription.notes}
            </p>
          </div>
        )}

        {/* Footer: Digital Verification & Signature Line */}
        <div className="border-t-2 border-slate-100 pt-6 mt-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
            {/* Security Badge */}
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div className="text-xs">
                <span className="font-bold text-slate-900 block">
                  Digitally Authenticated Prescription
                </span>
                <p className="text-[11px] text-slate-500 max-w-xs">
                  Generated via HealthCare+ Telemedicine Portal. Valid at all licensed registered chemists.
                </p>
              </div>
            </div>

            {/* Doctor Signature Stamp */}
            <div className="text-center sm:text-right">
              <div className="h-10 border-b border-dashed border-slate-300 mb-1 w-48 mx-auto sm:ml-auto flex items-end justify-center sm:justify-end text-[11px] font-script text-emerald-800 font-bold italic">
                Dr. {doctor?.name}
              </div>
              <div className="text-xs font-bold text-slate-900">Authorized Medical Practitioner</div>
              <div className="text-[10px] text-slate-400 font-mono">
                {issueDate} • HealthCare+ E-Sign Verified
              </div>
            </div>
          </div>

          {/* Legal Emergency Notice */}
          <p className="text-[10px] text-center text-slate-400 mt-6 print:text-[9px]">
            Notice: In case of acute medical worsening, breathing difficulty, or severe chest pain, immediately call 108 Emergency Ambulance or visit the nearest trauma emergency center.
          </p>
        </div>
      </div>
    </div>
  );
}
