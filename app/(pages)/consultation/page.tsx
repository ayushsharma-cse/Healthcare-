import Link from "next/link";
import { Video, CalendarCheck, Mail, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function ConsultationPage() {
  const demoMode = process.env.VIDEO_DEMO_MODE === "true" && process.env.NODE_ENV !== "production";
  const steps = [
    { icon: CalendarCheck, title: "Book a video slot", text: "Pick a hospital, department and a doctor's time slot, then choose “Video Consultation” at checkout." },
    { icon: Mail, title: "Get your private link", text: "After payment you receive a link unique to your appointment by email and on your dashboard." },
    { icon: Video, title: "Join on time", text: "The room opens 15 minutes before your slot. Only you and your doctor can enter." },
  ];

  return (
    <div className="min-h-screen bg-emerald-50 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex h-14 w-14 rounded-2xl bg-emerald-600 text-white items-center justify-center mb-4">
            <Video className="h-7 w-7" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900">Online Video Consultation</h1>
          <p className="text-slate-600 mt-3">Consult a hospital doctor from home, without travelling.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3 mb-10">
          {steps.map((s, i) => (
            <div key={s.title} className="bg-white rounded-2xl p-5 border border-emerald-100 shadow-sm">
              <s.icon className="h-6 w-6 text-emerald-600 mb-3" />
              <h2 className="font-semibold text-slate-900 mb-1">{i + 1}. {s.title}</h2>
              <p className="text-sm text-slate-600">{s.text}</p>
            </div>
          ))}
        </div>

        {demoMode && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
            <p className="text-sm text-amber-900 mb-3">
              <strong>Demo mode is on.</strong> Try a live call without logging in: open the demo room in two windows, one as patient and one as doctor.
            </p>
            <Link href="/consultation/demo">
              <Button className="bg-amber-500 hover:bg-amber-600 text-white">Try a Demo Call</Button>
            </Link>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/appointments/hospitals">
            <Button className="w-full sm:w-auto h-12 px-8 bg-emerald-600 hover:bg-emerald-700">Book a Video Consultation</Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="outline" className="w-full sm:w-auto h-12 px-8">My Appointments</Button>
          </Link>
          <Link href="/doctor/workspace">
            <Button variant="ghost" className="w-full sm:w-auto h-12 px-8"><Stethoscope className="h-4 w-4 mr-2" />Doctor Workspace</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
