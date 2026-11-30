"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Clock, X, CheckCircle, Building, Stethoscope, Calendar, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

interface AppointmentBookingProps {
  onClose: () => void;
  preselectedService?: string;
}

interface HospitalItem {
  id: string;
  name: string;
  city: string;
}

interface ServiceItem {
  id: string;
  name: string;
  price: number;
}

export function AppointmentBooking({ onClose }: AppointmentBookingProps) {
  const router = useRouter();
  const { data: session } = useSession();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);

  const [selectedHospital, setSelectedHospital] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1); // Default to tomorrow
    return d.toISOString().split("T")[0];
  });
  const [time, setTime] = useState("10:00");
  const [type, setType] = useState<"IN_PERSON" | "VIDEO_CALL">("IN_PERSON");
  const [notes, setNotes] = useState("");

  const [confirmedAppointment, setConfirmedAppointment] = useState<any | null>(null);

  // Fetch approved hospitals
  useEffect(() => {
    fetch("/api/hospitals")
      .then((res) => (res.ok ? res.json() : []))
      .then((data: HospitalItem[]) => {
        setHospitals(data || []);
        if (data.length > 0) {
          setSelectedHospital(data[0].id);
        }
      })
      .catch((err) => console.error("Error loading hospitals:", err));
  }, []);

  // Fetch services when hospital changes
  useEffect(() => {
    if (!selectedHospital) return;
    setLoadingServices(true);
    fetch(`/api/hospitals/${selectedHospital}/departments`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data: ServiceItem[]) => {
        setServices(data || []);
        if (data.length > 0) {
          setSelectedService(data[0].id);
        } else {
          setSelectedService("");
        }
      })
      .catch((err) => console.error("Error loading services:", err))
      .finally(() => setLoadingServices(false));
  }, [selectedHospital]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (step === 1) {
      if (!selectedHospital || !selectedService) {
        toast.error("Please select both a hospital and a department");
        return;
      }
      setStep(2);
      return;
    }

    // Step 2: Confirm & Book
    if (!session?.user) {
      toast.error("Please sign in to confirm your appointment.");
      router.push(`/login?callbackUrl=${encodeURIComponent("/appointments/hospitals")}`);
      return;
    }

    try {
      setLoading(true);
      const startTime = new Date(`${date}T${time}:00+05:30`);
      const endTime = new Date(startTime.getTime() + 30 * 60 * 1000);

      const res = await fetch("/api/appointments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hospitalId: selectedHospital,
          serviceId: selectedService,
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          type,
          notes,
          paymentMethod: "PAY_AT_HOSPITAL",
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to book appointment");

      setConfirmedAppointment(data.appointment);
      toast.success("Appointment booked successfully!");
    } catch (err: any) {
      toast.error(err.message || "Booking failed");
    } finally {
      setLoading(false);
    }
  };

  const currentHospital = hospitals.find((h) => h.id === selectedHospital);
  const currentService = services.find((s) => s.id === selectedService);

  if (confirmedAppointment) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
        <Card className="w-full max-w-md rounded-3xl shadow-2xl border-none">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-3 p-3 bg-emerald-100 rounded-2xl w-fit text-emerald-600">
              <CheckCircle className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl font-black text-slate-900">Appointment Confirmed!</CardTitle>
            <CardDescription>Your digital OPD ticket has been issued.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Hospital:</span>
                <span className="font-bold text-slate-800 text-right">{currentHospital?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Department:</span>
                <span className="font-bold text-slate-800">{currentService?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Date & Time:</span>
                <span className="font-bold text-emerald-700">{date} at {time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Consultation Mode:</span>
                <span className="font-bold text-slate-800">
                  {type === "VIDEO_CALL" ? "Online Video Consult" : "In-Person Visit"}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2">
                <span className="text-slate-500 font-medium">Fee:</span>
                <span className="font-bold text-slate-900">
                  {currentService?.price === 0 ? "Free (Govt. OPD)" : `₹${(currentService?.price || 0) / 100} (Pay at Counter)`}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-500 text-center">
              A confirmation email has been dispatched. Please present your token ID at the reception counter.
            </p>
          </CardContent>
          <CardFooter className="flex flex-col gap-2 pt-0">
            <Link href={`/appointments/confirmation/${confirmedAppointment.id}`} className="w-full">
              <Button className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12">
                View Official Slip / Print Ticket
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </Link>
            <Button variant="ghost" onClick={onClose} className="w-full rounded-2xl text-slate-600">
              Close
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in">
      <Card className="w-full max-w-lg rounded-3xl shadow-2xl border-none overflow-hidden bg-white">
        <CardHeader className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-white/80 hover:text-white p-1 rounded-full hover:bg-white/10 transition"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="inline-flex items-center gap-1.5 bg-white/20 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full w-fit mb-1">
            Step {step} of 2
          </div>
          <CardTitle className="text-2xl font-black">Book Appointment</CardTitle>
          <CardDescription className="text-emerald-100">
            {step === 1 ? "Select hospital and medical department" : "Choose your date, time slot & consultation type"}
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="p-6 space-y-4">
            {step === 1 ? (
              <>
                {/* Hospital Select */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-emerald-600" />
                    Select Hospital
                  </Label>
                  <Select value={selectedHospital} onValueChange={setSelectedHospital}>
                    <SelectTrigger className="rounded-2xl h-12 border-slate-200">
                      <SelectValue placeholder="Choose a hospital" />
                    </SelectTrigger>
                    <SelectContent>
                      {hospitals.map((h) => (
                        <SelectItem key={h.id} value={h.id}>
                          {h.name} ({h.city})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Service / Department Select */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-emerald-600" />
                    Department / Specialty
                  </Label>
                  {loadingServices ? (
                    <div className="h-12 border border-slate-200 rounded-2xl flex items-center justify-center text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading departments...
                    </div>
                  ) : (
                    <Select value={selectedService} onValueChange={setSelectedService}>
                      <SelectTrigger className="rounded-2xl h-12 border-slate-200">
                        <SelectValue placeholder="Choose department" />
                      </SelectTrigger>
                      <SelectContent>
                        {services.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} — {s.price === 0 ? "Free OPD" : `₹${s.price / 100}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="p-4 bg-emerald-50 rounded-2xl text-xs text-emerald-800 flex items-center justify-between">
                  <span>Want to pick specific specialist doctors or view map?</span>
                  <Link href="/appointments/hospitals" onClick={onClose} className="font-bold text-emerald-700 hover:underline">
                    Browse All Facilities →
                  </Link>
                </div>
              </>
            ) : (
              <>
                {/* Consultation Type */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Consultation Mode</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setType("IN_PERSON")}
                      className={`p-3 rounded-2xl border text-sm font-bold text-left transition ${
                        type === "IN_PERSON"
                          ? "bg-emerald-50 border-emerald-500 text-emerald-800 shadow-sm"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      In-Person OPD
                    </button>
                    <button
                      type="button"
                      onClick={() => setType("VIDEO_CALL")}
                      className={`p-3 rounded-2xl border text-sm font-bold text-left transition ${
                        type === "VIDEO_CALL"
                          ? "bg-emerald-50 border-emerald-500 text-emerald-800 shadow-sm"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      Video Consultation
                    </button>
                  </div>
                </div>

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Date</Label>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="rounded-2xl h-11 border-slate-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Time Slot</Label>
                    <Select value={time} onValueChange={setTime}>
                      <SelectTrigger className="rounded-2xl h-11 border-slate-200">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "14:00", "14:30", "15:00", "15:30", "16:00"].map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider">Symptoms / Notes (Optional)</Label>
                  <Textarea
                    placeholder="Brief description of symptoms..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-2xl border-slate-200 text-sm h-20"
                  />
                </div>
              </>
            )}
          </CardContent>

          <CardFooter className="p-6 pt-0 flex gap-3">
            {step === 2 && (
              <Button type="button" variant="outline" onClick={() => setStep(1)} className="rounded-2xl h-12 flex-1">
                Back
              </Button>
            )}
            <Button
              type="submit"
              disabled={loading}
              className="rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-12 flex-1"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Booking...
                </>
              ) : step === 1 ? (
                "Continue to Date & Time"
              ) : (
                "Confirm & Book Ticket"
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
