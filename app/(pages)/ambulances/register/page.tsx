// app/(pages)/ambulances/register/page.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Ambulance,
  ShieldCheck,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Truck,
  ArrowRight,
  Phone,
  User,
  MapPin,
  Stethoscope,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const EQUIPMENT_OPTIONS = [
  "Medical Oxygen Cylinder",
  "Foldable Patient Stretcher",
  "First Aid Kit & Trauma Bag",
  "Emergency Siren & Flashing Beacon",
  "Defibrillator / AED",
  "Ventilator / Suction Machine",
  "Air Conditioning & Climate Control",
  "Wheelchair Access Ramp",
];

export default function AmbulanceRegisterPage() {
  const [form, setForm] = useState({
    driverName: "",
    contactNumber: "",
    licensePlate: "",
    drivingLicenseNumber: "",
    vehicleModel: "",
    region: "",
    type: "BASIC_LIFE_SUPPORT",
    hospitalId: "",
  });

  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([
    "Medical Oxygen Cylinder",
    "Foldable Patient Stretcher",
    "First Aid Kit & Trauma Bag",
    "Emergency Siren & Flashing Beacon",
  ]);

  // Documents state (base64 data strings for preview and storage)
  const [documents, setDocuments] = useState<{
    drivingLicenseUrl: string | null;
    rcDocumentUrl: string | null;
    vehiclePhotoUrl: string | null;
  }>({
    drivingLicenseUrl: null,
    rcDocumentUrl: null,
    vehiclePhotoUrl: null,
  });

  const [loading, setLoading] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<any | null>(null);

  const compressFile = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (file.type === "application/pdf") {
        const reader = new FileReader();
        reader.onload = (event) => resolve(event.target?.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }

      const img = new Image();
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_DIM = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height && width > MAX_DIM) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else if (height > MAX_DIM) {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", 0.72);
        resolve(compressed);
      };
      img.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (
    field: "drivingLicenseUrl" | "rcDocumentUrl" | "vehiclePhotoUrl",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size should be less than 10MB");
      return;
    }

    setUploadingField(field);
    try {
      const dataUrl = await compressFile(file);
      setDocuments((prev) => ({
        ...prev,
        [field]: dataUrl,
      }));
    } catch {
      alert("Failed to process file.");
    } finally {
      setUploadingField(null);
    }
  };

  const toggleEquipment = (item: string) => {
    setSelectedEquipment((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const payload = {
        driverName: form.driverName.trim(),
        licensePlate: form.licensePlate.trim().toUpperCase(),
        contactNumber: form.contactNumber.trim(),
        region: form.region.trim(),
        type: form.type,
        vehicleModel: form.vehicleModel.trim() || "Force Traveller",
        equipment: selectedEquipment,
        drivingLicenseNumber: form.drivingLicenseNumber.trim() || undefined,
        drivingLicenseUrl: documents.drivingLicenseUrl || undefined,
        rcDocumentUrl: documents.rcDocumentUrl || undefined,
        vehiclePhotoUrl: documents.vehiclePhotoUrl || undefined,
        hospitalId: form.hospitalId.trim() || undefined,
      };

      const res = await fetch("/api/ambulances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to register ambulance.");
      }

      setSuccessData(data);
    } catch (err: any) {
      setErrorMsg(err.message || "Something went wrong. Please check your inputs.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="min-h-screen bg-gradient-to-b from-emerald-50/50 via-white to-slate-50 py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header Banner */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <Ambulance className="w-4 h-4 text-emerald-700" />
            Ambulance Fleet Network
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Register Your Vehicle as an Ambulance
          </h1>
          <p className="mt-2 text-slate-600 max-w-xl mx-auto text-sm sm:text-base">
            Join the 108 emergency response network. Help save lives in your region
            with verified emergency dispatches.
          </p>
        </div>

        {/* Success Card */}
        {successData ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl border border-emerald-200 shadow-xl p-8 text-center"
          >
            <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-emerald-600">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">
              Registration Submitted Successfully!
            </h2>
            <p className="text-slate-600 max-w-md mx-auto mb-6 text-sm">
              Your application for vehicle{" "}
              <span className="font-semibold text-emerald-700">
                {successData.licensePlate}
              </span>{" "}
              has been recorded and is currently under review by the Super Admin team.
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 max-w-md mx-auto text-left mb-6 text-xs text-slate-600 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-400">Driver Name:</span>
                <span className="font-semibold text-slate-800">{successData.driverName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">License Plate:</span>
                <span className="font-semibold text-slate-800">{successData.licensePlate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Verification Status:</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                  PENDING_REVIEW
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/ambulances/driver">
                <Button className="w-full sm:w-auto rounded-full bg-emerald-600 hover:bg-emerald-700 px-6">
                  Go to Driver Console
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/ambulances">
                <Button variant="outline" className="w-full sm:w-auto rounded-full px-6">
                  Back to Directory
                </Button>
              </Link>
            </div>
          </motion.div>
        ) : (
          /* Registration Form */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-10"
          >
            {errorMsg && (
              <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 p-4 text-red-700 flex items-start gap-3 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-6">
              {/* Section 1: Driver Information */}
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-600" />
                  1. Driver Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Driver Full Name *
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g. Rajesh Kumar"
                      value={form.driverName}
                      onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contact / WhatsApp Mobile Number *
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="+91 9876543210"
                      value={form.contactNumber}
                      onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Driving License (DL) Number
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g. DL-0420110012345"
                      value={form.drivingLicenseNumber}
                      onChange={(e) =>
                        setForm({ ...form, drivingLicenseNumber: e.target.value })
                      }
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Primary Operating Region / District *
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g. Dehradun / Haridwar / Rishikesh"
                      value={form.region}
                      onChange={(e) => setForm({ ...form, region: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Vehicle Specification */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  2. Vehicle Specification
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vehicle License Plate Number (RC) *
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g. UK07AB1234"
                      value={form.licensePlate}
                      onChange={(e) => setForm({ ...form, licensePlate: e.target.value })}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vehicle Make & Model
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                      placeholder="e.g. Force Traveller / Mahindra Bolero / Tata Winger"
                      value={form.vehicleModel}
                      onChange={(e) => setForm({ ...form, vehicleModel: e.target.value })}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ambulance Classification *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        {
                          id: "BASIC_LIFE_SUPPORT",
                          title: "Basic Life Support (BLS)",
                          desc: "Oxygen, Stretcher, First Aid Kit",
                        },
                        {
                          id: "ADVANCED_LIFE_SUPPORT",
                          title: "Advanced Life Support (ALS)",
                          desc: "ICU, Ventilator, Defibrillator, Paramedic",
                        },
                        {
                          id: "PATIENT_TRANSPORT",
                          title: "Patient Transport (PTS)",
                          desc: "Non-critical patient transfers",
                        },
                      ].map((type) => (
                        <div
                          key={type.id}
                          onClick={() => setForm({ ...form, type: type.id })}
                          className={`cursor-pointer border rounded-2xl p-3.5 text-left transition-all ${
                            form.type === type.id
                              ? "border-emerald-600 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          <div className="text-xs font-bold text-slate-900">{type.title}</div>
                          <div className="text-[11px] text-slate-500 mt-1">{type.desc}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Equipment Checklist */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-emerald-600" />
                  3. Emergency Equipment On-board
                </h3>
                <p className="text-xs text-slate-500 mb-3">
                  Check all verified medical equipment installed in this ambulance.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EQUIPMENT_OPTIONS.map((item) => (
                    <label
                      key={item}
                      className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-50 cursor-pointer text-xs font-medium text-slate-700 select-none"
                    >
                      <input
                        type="checkbox"
                        checked={selectedEquipment.includes(item)}
                        onChange={() => toggleEquipment(item)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </div>

              {/* Section 4: Document Verification Uploads */}
              <div className="pt-4 border-t border-slate-100">
                <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  4. Proof & Verification Documents
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Super Admin verifies these documents before approving your vehicle into the 108
                  active fleet.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Driving License */}
                  <div className="border border-dashed border-slate-300 rounded-2xl p-4 text-center hover:border-emerald-500 transition-colors">
                    <FileText className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                    <div className="text-xs font-semibold text-slate-800 mb-1">
                      Driving License
                    </div>
                    <label className="cursor-pointer inline-block text-[11px] font-medium text-emerald-600 hover:text-emerald-700">
                      {uploadingField === "drivingLicenseUrl"
                        ? "Optimizing..."
                        : documents.drivingLicenseUrl
                        ? "Change File"
                        : "Upload DL"}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        disabled={uploadingField !== null}
                        className="hidden"
                        onChange={(e) => handleFileUpload("drivingLicenseUrl", e)}
                      />
                    </label>
                    {documents.drivingLicenseUrl && (
                      <div className="mt-2 text-[10px] text-emerald-600 font-medium">
                        ✓ File attached & optimized
                      </div>
                    )}
                  </div>

                  {/* Vehicle RC */}
                  <div className="border border-dashed border-slate-300 rounded-2xl p-4 text-center hover:border-emerald-500 transition-colors">
                    <FileText className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                    <div className="text-xs font-semibold text-slate-800 mb-1">
                      Vehicle RC Copy
                    </div>
                    <label className="cursor-pointer inline-block text-[11px] font-medium text-emerald-600 hover:text-emerald-700">
                      {uploadingField === "rcDocumentUrl"
                        ? "Optimizing..."
                        : documents.rcDocumentUrl
                        ? "Change File"
                        : "Upload RC"}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        disabled={uploadingField !== null}
                        className="hidden"
                        onChange={(e) => handleFileUpload("rcDocumentUrl", e)}
                      />
                    </label>
                    {documents.rcDocumentUrl && (
                      <div className="mt-2 text-[10px] text-emerald-600 font-medium">
                        ✓ File attached & optimized
                      </div>
                    )}
                  </div>

                  {/* Vehicle Photo */}
                  <div className="border border-dashed border-slate-300 rounded-2xl p-4 text-center hover:border-emerald-500 transition-colors">
                    <UploadCloud className="w-6 h-6 mx-auto mb-2 text-slate-400" />
                    <div className="text-xs font-semibold text-slate-800 mb-1">
                      Vehicle & Interior Photo
                    </div>
                    <label className="cursor-pointer inline-block text-[11px] font-medium text-emerald-600 hover:text-emerald-700">
                      {uploadingField === "vehiclePhotoUrl"
                        ? "Optimizing..."
                        : documents.vehiclePhotoUrl
                        ? "Change Photo"
                        : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingField !== null}
                        className="hidden"
                        onChange={(e) => handleFileUpload("vehiclePhotoUrl", e)}
                      />
                    </label>
                    {documents.vehiclePhotoUrl && (
                      <div className="mt-2 text-[10px] text-emerald-600 font-medium">
                        ✓ Photo attached
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit CTA */}
              <div className="pt-4">
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20"
                >
                  {loading ? "Submitting Registration..." : "Submit Ambulance for Verification"}
                </Button>
                <p className="text-[11px] text-center text-slate-400 mt-2">
                  By registering, you confirm that your vehicle meets road safety and emergency
                  medical guidelines.
                </p>
              </div>
            </form>
          </motion.div>
        )}
      </div>
    </section>
  );
}
