"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  CheckCircle,
  XCircle,
  Building2,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Loader,
  Truck,
  FileText,
  Shield,
  Activity,
  Link2,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

type Hospital = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone?: string;
  applicantEmail?: string;
  registrationNumber: string;
  stateMedicalCouncil: string;
  establishedYear: number;
  emergencyServices: boolean;
  documentUrl: string;
  createdAt: string;
};

type Ambulance = {
  id: string;
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  region: string;
  type?: string;
  vehicleModel?: string;
  equipment?: string[];
  drivingLicenseNumber?: string;
  drivingLicenseUrl?: string;
  rcDocumentUrl?: string;
  vehiclePhotoUrl?: string;
  hasDrivingLicense?: boolean;
  hasRcDocument?: boolean;
  hasVehiclePhoto?: boolean;
  createdAt: string;
};

export default function SuperAdminDashboard() {
  const [activeTab, setActiveTab] = useState<"hospitals" | "ambulances">("hospitals");
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState<string | null>(null);
  const [auditLoading, setAuditLoading] = useState<string | null>(null);
  const [auditMap, setAuditMap] = useState<Record<string, any>>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const runAudit = async (id: string) => {
    setAuditLoading(id);
    try {
      const res = await fetch(`/api/super-admin/ambulances/verify?id=${id}`);
      const data = await res.json();
      if (data.verification) {
        setAuditMap((prev) => ({ ...prev, [id]: data.verification }));
      }
    } catch {
      alert("Verification audit engine failed to respond.");
    } finally {
      setAuditLoading(null);
    }
  };

  const viewDocument = async (id: string, type: "dl" | "rc" | "photo", title: string) => {
    setDocLoading(`${id}-${type}`);
    try {
      const res = await fetch(`/api/super-admin/ambulances?docId=${id}&docType=${type}`);
      const data = await res.json();
      if (data.url) {
        const isPdf = data.url.startsWith("data:application/pdf");
        const w = window.open("");
        if (w) {
          if (isPdf) {
            w.document.write(`<title>${title}</title><iframe src="${data.url}" style="width:100%;height:100vh;border:none;"></iframe>`);
          } else {
            w.document.write(`<title>${title}</title><div style="text-align:center;padding:24px;background:#f8fafc;min-height:100vh;"><img src="${data.url}" style="max-width:90%;max-height:88vh;border-radius:12px;box-shadow:0 10px 25px rgba(0,0,0,0.15);display:block;margin:auto;"/></div>`);
          }
        }
      } else {
        alert("Document not found.");
      }
    } catch {
      alert("Failed to load document preview.");
    } finally {
      setDocLoading(null);
    }
  };

  // 🏥 Fetch Hospitals
  const fetchHospitals = async () => {
    try {
      const res = await fetch("/api/super-admin");
      if (!res.ok) throw new Error("Failed to fetch hospitals");
      const data = await res.json();
      setHospitals(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  // 🚑 Fetch Ambulances
  const fetchAmbulances = async () => {
    try {
      const res = await fetch("/api/super-admin/ambulances");
      if (!res.ok) throw new Error("Failed to fetch ambulances");
      const data = await res.json();
      setAmbulances(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  // 🧭 Load both
  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    await Promise.all([fetchHospitals(), fetchAmbulances()]);
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // 🧾 Handle Actions (Hospitals)
  const handleHospitalAction = async (
    hospitalId: string,
    applicantEmail: string | null | undefined,
    action: "APPROVE" | "REJECT"
  ) => {
    if (!applicantEmail && action === "APPROVE") {
      setError("Cannot approve: Applicant email is missing.");
      return;
    }
    setActionLoading(hospitalId);
    try {
      const res = await fetch("/api/super-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId,
          adminEmail: applicantEmail,
          action,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to process request");

      setSuccess(data.msg);
      setHospitals((prev) => prev.filter((h) => h.id !== hospitalId));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  // 🚦 Handle Actions (Ambulances)
  const handleAmbulanceAction = async (ambulanceId: string, action: "APPROVE" | "REJECT") => {
    let rejectionReason: string | null = null;
    if (action === "REJECT") {
      rejectionReason = prompt("Please enter the reason for rejection (e.g., Invalid DL, Expired RC, Missing Equipment):");
      if (rejectionReason === null) return; // User cancelled
    }

    setActionLoading(ambulanceId);
    try {
      const res = await fetch("/api/super-admin/ambulances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ambulanceId, action, rejectionReason }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || "Failed to process request");

      setSuccess(data.msg);
      setAmbulances((prev) => prev.filter((a) => a.id !== ambulanceId));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b border-border">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center gap-3 mb-2">
            <Building2 className="h-8 w-8 text-primary" />
            <h1 className="text-4xl font-bold text-foreground">Super Admin Dashboard</h1>
          </div>
          <p className="text-muted-foreground">Review hospitals and ambulance registrations</p>

          {/* Tabs */}
          <div className="mt-6 flex gap-3">
            <Button
              variant={activeTab === "hospitals" ? "default" : "outline"}
              onClick={() => setActiveTab("hospitals")}
            >
              Hospitals
            </Button>
            <Button
              variant={activeTab === "ambulances" ? "default" : "outline"}
              onClick={() => setActiveTab("ambulances")}
            >
              Ambulances
            </Button>
          </div>
        </div>
      </div>

      {/* Alerts */}
      <section className="py-8 px-4">
        <div className="container mx-auto">
          {error && (
            <div className="mb-6 p-4 bg-red-100 border border-red-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600" />
              <div>
                <h3 className="font-semibold text-red-600">Error</h3>
                <p className="text-sm">{error}</p>
              </div>
            </div>
          )}
          {success && (
            <div className="mb-6 p-4 bg-green-100 border border-green-200 rounded-lg flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <h3 className="font-semibold text-green-600">Success</h3>
                <p className="text-sm">{success}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-16">
          <Loader className="h-8 w-8 text-primary animate-spin mb-4" />
          <p className="text-muted-foreground">Loading pending items...</p>
        </div>
      )}

      {/* 🏥 Hospitals Tab */}
      {!loading && activeTab === "hospitals" && (
        <section className="py-8 px-4">
          <div className="container mx-auto">
            {hospitals.length === 0 ? (
              <Card className="border-0 shadow-sm text-center py-16">
                <CardContent>
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-semibold mb-2">No Pending Hospitals</h3>
                  <p className="text-muted-foreground">All hospital applications are reviewed.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6">
                {hospitals.map((h) => (
                  <Card key={h.id} className="shadow-sm hover:shadow-md transition-shadow">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-2xl">
                        <Building2 className="h-6 w-6 text-primary" /> {h.name}
                      </CardTitle>
                      <CardDescription>Hospital Registration</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid md:grid-cols-2 gap-6 mb-6">
                        <div className="flex gap-3">
                          <MapPin className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Location</p>
                            <p>{h.address}</p>
                            <p>{h.city}</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <Phone className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Phone</p>
                            <p>{h.phone || "N/A"}</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <Mail className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Applicant Email</p>
                            <p>{h.applicantEmail || "N/A"}</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <Calendar className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Submitted</p>
                            <p>{new Date(h.createdAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <FileText className="h-5 w-5 text-emerald-600" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Registration No.</p>
                            <p className="font-semibold">{h.registrationNumber}</p>
                          </div>
                        </div>
                        <div className="flex gap-3">
                          <Shield className="h-5 w-5 text-emerald-600" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Council & Year</p>
                            <p>{h.stateMedicalCouncil} (Est. {h.establishedYear})</p>
                          </div>
                        </div>
                        <div className="flex gap-3 md:col-span-2 bg-emerald-50 dark:bg-emerald-950/20 p-4 rounded-lg border border-emerald-100 dark:border-emerald-900">
                          <Activity className="h-5 w-5 text-emerald-600" />
                          <div>
                            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-400">Emergency Services</p>
                            <p className="text-emerald-900 dark:text-emerald-300 font-semibold">{h.emergencyServices ? "Available 24/7" : "Not Currently Available"}</p>
                          </div>
                        </div>
                        <div className="flex gap-3 md:col-span-2 bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-100 dark:border-blue-900 mb-2">
                          <Link2 className="h-5 w-5 text-blue-600" />
                          <div className="w-full overflow-hidden">
                            <p className="text-sm font-medium text-blue-800 dark:text-blue-400">Verification Documents</p>
                            <a href={h.documentUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline break-all font-medium inline-block mt-1">
                              View Attached Documents ↗
                            </a>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <Button
                          onClick={() =>
                            handleHospitalAction(h.id, h.applicantEmail, "APPROVE")
                          }
                          disabled={!h.applicantEmail || actionLoading === h.id}
                        >
                          {actionLoading === h.id ? (
                            <Loader className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle className="mr-2 h-4 w-4" />
                          )}
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleHospitalAction(h.id, h.applicantEmail, "REJECT")}
                          disabled={actionLoading === h.id}
                        >
                          {actionLoading === h.id ? (
                            <Loader className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <XCircle className="mr-2 h-4 w-4" />
                          )}
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 🚑 Ambulances Tab */}
      {!loading && activeTab === "ambulances" && (
        <section className="py-8 px-4">
          <div className="container mx-auto">
            {ambulances.length === 0 ? (
              <Card className="border-0 shadow-sm text-center py-16">
                <CardContent>
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-semibold mb-2">No Pending Ambulances</h3>
                  <p className="text-muted-foreground">All ambulance registrations are reviewed.</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6">
                {ambulances.map((a) => (
                  <Card key={a.id} className="shadow-sm hover:shadow-md transition-shadow border-slate-200">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-2 text-xl font-bold">
                          <Truck className="h-5 w-5 text-emerald-600" /> {a.driverName}
                          <span className="text-sm font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
                            {a.licensePlate}
                          </span>
                        </CardTitle>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold uppercase">
                          {a.type ? a.type.replace(/_/g, " ") : "BASIC LIFE SUPPORT"}
                        </span>
                      </div>
                      <CardDescription>
                        {a.vehicleModel || "Emergency Response Ambulance"} • Operating in {a.region}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Driver & Vehicle Metadata */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-3.5 rounded-2xl text-xs">
                        <div>
                          <p className="text-muted-foreground font-medium">Contact Phone</p>
                          <p className="font-semibold text-slate-900">{a.contactNumber}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground font-medium">Driving License No.</p>
                          <p className="font-semibold text-slate-900">{a.drivingLicenseNumber || "Not Provided"}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground font-medium">Region / City</p>
                          <p className="font-semibold text-slate-900">{a.region}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground font-medium">Registration Date</p>
                          <p className="font-semibold text-slate-900">{new Date(a.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>

                      {/* Equipment Tags */}
                      {a.equipment && a.equipment.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-600 mb-1.5">Equipment On-board:</p>
                          <div className="flex flex-wrap gap-1.5">
                            {a.equipment.map((item, idx) => (
                              <span
                                key={idx}
                                className="text-[11px] bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md"
                              >
                                ✓ {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Verification Documents & Photos Preview */}
                      <div>
                        <p className="text-xs font-semibold text-slate-600 mb-1.5">Proof Documents Uploaded:</p>
                        <div className="flex flex-wrap gap-2">
                          {a.hasDrivingLicense || a.drivingLicenseUrl ? (
                            <button
                              type="button"
                              disabled={docLoading === `${a.id}-dl`}
                              onClick={() => viewDocument(a.id, "dl", `Driving License - ${a.driverName}`)}
                              className="text-xs text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium transition-colors inline-flex items-center gap-1.5"
                            >
                              📄 {docLoading === `${a.id}-dl` ? "Loading DL..." : "View Driving License"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl">
                              No DL Uploaded
                            </span>
                          )}

                          {a.hasRcDocument || a.rcDocumentUrl ? (
                            <button
                              type="button"
                              disabled={docLoading === `${a.id}-rc`}
                              onClick={() => viewDocument(a.id, "rc", `Vehicle RC - ${a.licensePlate}`)}
                              className="text-xs text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium transition-colors inline-flex items-center gap-1.5"
                            >
                              📋 {docLoading === `${a.id}-rc` ? "Loading RC..." : "View Vehicle RC"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl">
                              No RC Uploaded
                            </span>
                          )}

                          {a.hasVehiclePhoto || a.vehiclePhotoUrl ? (
                            <button
                              type="button"
                              disabled={docLoading === `${a.id}-photo`}
                              onClick={() => viewDocument(a.id, "photo", `Vehicle Photo - ${a.licensePlate}`)}
                              className="text-xs text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium transition-colors inline-flex items-center gap-1.5"
                            >
                              🚐 {docLoading === `${a.id}-photo` ? "Loading Photo..." : "View Vehicle & Interior Photo"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 bg-slate-100 px-2.5 py-1 rounded-xl">
                              No Vehicle Photo
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Government & RTO Cross-Verification Tools */}
                      <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            Official Government Verification & Cross-Checks
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">
                            MoRTH / Parivahan Sewa
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                          Verify vehicle legitimacy, ambulance commercial registration, and driver license authenticity before approval:
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <a
                            href={`https://parivahan.gov.in/rcdlstatus/?pur_cd=102`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3 py-1.5 rounded-xl font-medium transition-colors"
                          >
                            <span>🔍 Check RC on Parivahan</span>
                            <span className="font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded text-[10px] font-bold">
                              {a.licensePlate}
                            </span>
                            <ExternalLink className="w-3 h-3 text-slate-400" />
                          </a>

                          {a.drivingLicenseNumber && (
                            <a
                              href={`https://parivahan.gov.in/rcdlstatus/?pur_cd=101`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3 py-1.5 rounded-xl font-medium transition-colors"
                            >
                              <span>🪪 Check DL on Sarathi</span>
                              <span className="font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                {a.drivingLicenseNumber}
                              </span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          )}

                          <a
                            href={`tel:${a.contactNumber}`}
                            className="inline-flex items-center gap-1.5 text-xs bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3 py-1.5 rounded-xl font-medium transition-colors"
                          >
                            <Phone className="w-3 h-3 text-emerald-600" />
                            <span>Verify Phone: {a.contactNumber}</span>
                          </a>
                        </div>

                        {/* Verification Criteria Checklist */}
                        <div className="mt-2 pt-2 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-600">
                          <div>• <strong>RC Vehicle Class:</strong> Must be registered as &apos;Ambulance / Emergency&apos;</div>
                          <div>• <strong>Fitness & Insurance:</strong> Commercial insurance & fitness must be active</div>
                          <div>• <strong>Driver Endorsement:</strong> DL must have commercial / transport badge</div>
                          <div>• <strong>Physical Readiness:</strong> Visible beacon, stretcher & oxygen cylinder</div>
                        </div>

                        {/* ⚡ Free Automated Audit Action */}
                        <div className="pt-2 flex items-center justify-between border-t border-slate-200/60">
                          <button
                            type="button"
                            onClick={() => runAudit(a.id)}
                            disabled={auditLoading === a.id}
                            className="inline-flex items-center gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-white font-semibold px-3 py-1.5 rounded-xl shadow-sm transition-all"
                          >
                            ⚡ {auditLoading === a.id ? "Analyzing Registry & Docs..." : "Run Free Automated Audit"}
                          </button>
                          <span className="text-[10px] text-slate-500 font-medium">100% In-App • ₹0 Cost</span>
                        </div>

                        {/* Audit Result Box */}
                        {auditMap[a.id] && (
                          <div
                            className={`mt-3 p-3 rounded-xl border text-xs space-y-2 ${
                              auditMap[a.id].trustLevel === "HIGH"
                                ? "bg-emerald-50/90 border-emerald-200 text-emerald-950"
                                : auditMap[a.id].trustLevel === "MEDIUM"
                                ? "bg-amber-50/90 border-amber-200 text-amber-950"
                                : "bg-rose-50/90 border-rose-200 text-rose-950"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold flex items-center gap-1.5">
                                Automated Trust Score:
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                                    auditMap[a.id].trustLevel === "HIGH"
                                      ? "bg-emerald-600 text-white"
                                      : auditMap[a.id].trustLevel === "MEDIUM"
                                      ? "bg-amber-600 text-white"
                                      : "bg-rose-600 text-white"
                                  }`}
                                >
                                  {auditMap[a.id].trustScore}% {auditMap[a.id].trustLevel}
                                </span>
                              </span>
                              <span className="font-semibold text-[11px] text-slate-700">
                                {auditMap[a.id].rtoOffice}
                              </span>
                            </div>

                            {/* Findings list */}
                            <div className="space-y-0.5 pt-1 border-t border-black/5 text-[11px]">
                              {auditMap[a.id].findings.map((f: string, i: number) => (
                                <p key={i} className="flex items-start gap-1">
                                  <span className="text-emerald-700 font-bold">✓</span> {f}
                                </p>
                              ))}
                            </div>

                            {/* Recommendations */}
                            {auditMap[a.id].recommendations.length > 0 && (
                              <div className="pt-1 border-t border-black/5 text-[11px] text-slate-700">
                                <span className="font-bold">Recommendations:</span>
                                {auditMap[a.id].recommendations.map((r: string, i: number) => (
                                  <p key={i} className="text-slate-600">
                                    • {r}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-3 pt-2 border-t border-slate-100">
                        <Button
                          onClick={() => handleAmbulanceAction(a.id, "APPROVE")}
                          disabled={actionLoading === a.id}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-semibold px-5"
                        >
                          {actionLoading === a.id ? (
                            <Loader className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle className="mr-2 h-4 w-4" />
                          )}
                          Approve Ambulance
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleAmbulanceAction(a.id, "REJECT")}
                          disabled={actionLoading === a.id}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 rounded-full text-xs font-semibold px-5"
                        >
                          {actionLoading === a.id ? (
                            <Loader className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <XCircle className="mr-2 h-4 w-4" />
                          )}
                          Reject with Reason
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
