"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import {
  Mail,
  Lock,
  Loader2,
  Building2,
  ArrowRight,
  AlertCircle,
  User,
  Shield,
  Stethoscope,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Pre-fill email or handle auth error query param
  useEffect(() => {
    const emailParam = searchParams.get("email");
    if (emailParam) {
      setEmail(emailParam);
    }
    const errorParam = searchParams.get("error");
    if (errorParam) {
      if (errorParam === "CredentialsSignin") {
        setErrorMsg("Invalid credentials. Please verify your email and password.");
      } else {
        setErrorMsg(`Authentication issue: ${errorParam}. Please sign in with your email and password.`);
      }
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        email: email.trim().toLowerCase(),
        password,
      });

      if (result?.error) {
        setLoading(false);
        setErrorMsg(result.error);
        return;
      }

      // Fetch the authenticated session to detect the user's role
      const session = await getSession();
      const role = (session?.user as any)?.role;

      // Check if user had a specific non-hospital callback (e.g. checkout)
      const callbackParam = searchParams.get("callbackUrl");
      if (
        callbackParam &&
        !callbackParam.includes("appointments/hospitals") &&
        !callbackParam.includes("login") &&
        !callbackParam.includes("signup")
      ) {
        window.location.href = callbackParam;
        return;
      }

      // Smart redirection based on role
      switch (role) {
        case "HOSPITAL_ADMIN":
          window.location.href = "/HospitalAdminPanel";
          break;
        case "DOCTOR":
          window.location.href = "/doctor/workspace";
          break;
        case "AGENT":
          window.location.href = "/ambulances";
          break;
        case "SUPER_ADMIN":
          window.location.href = "/super-admin/dashboard";
          break;
        case "PATIENT":
        default:
          window.location.href = "/dashboard";
          break;
      }
    } catch (err: any) {
      setLoading(false);
      setErrorMsg("Failed to sign in. Please check your network and credentials.");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-teal-50/30 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="flex items-center justify-center gap-2 mb-3">
          <div className="h-10 w-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-200">
            <Building2 className="h-6 w-6" />
          </div>
          <span className="font-extrabold text-2xl text-slate-800 tracking-tight">
            Uttarakhand <span className="text-emerald-600">Swasthya</span>
          </span>
        </Link>
        <h2 className="text-center text-3xl font-black text-slate-900 tracking-tight">
          Welcome Back
        </h2>
        <p className="mt-2 text-center text-sm text-slate-600">
          Sign in to access your portal, appointments, and dashboard.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-xl shadow-slate-200/70 rounded-3xl border border-slate-100">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  type="email"
                  required
                  placeholder="name@example.com"
                  className="pl-10 h-11 rounded-xl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  type="password"
                  required
                  placeholder="Enter your password"
                  className="pl-10 h-11 rounded-xl"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-lg shadow-emerald-200 gap-2 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin w-4 h-4 mr-2" />
                  Verifying Credentials...
                </>
              ) : (
                <>
                  Sign In to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          {/* Social Sign-in Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-3 text-slate-400 font-semibold">
                Or continue with
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
              className="h-10 rounded-xl border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              Google
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => signIn("github", { callbackUrl: "/dashboard" })}
              className="h-10 rounded-xl border-slate-200 text-xs font-semibold hover:bg-slate-50"
            >
              GitHub
            </Button>
          </div>

          {/* Quick Demo Accounts (No OTP Required) */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center gap-1.5 justify-center mb-2.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                1-Click Demo Logins (No OTP Needed)
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("patient@demo.com");
                  setPassword("demo123");
                }}
                className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 text-center transition-all"
              >
                👤 Patient Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("doctor@demo.com");
                  setPassword("demo123");
                }}
                className="px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 text-center transition-all"
              >
                🩺 Doctor Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("admin@demo.com");
                  setPassword("demo123");
                }}
                className="px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs font-bold hover:bg-blue-100 text-center transition-all"
              >
                🏥 Hospital Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("superadmin@demo.com");
                  setPassword("demo123");
                }}
                className="px-3 py-2 rounded-xl border border-purple-200 bg-purple-50 text-purple-800 text-xs font-bold hover:bg-purple-100 text-center transition-all"
              >
                🛡️ Super Admin
              </button>
            </div>
            <p className="text-[11px] text-slate-400 text-center mt-2">
              Password is pre-configured as <code className="font-mono text-emerald-700">demo123</code>
            </p>
          </div>

          {/* Footer note */}
          <div className="mt-6 pt-5 border-t border-slate-100 text-center">
            <p className="text-xs text-slate-500">
              Don&apos;t have an account yet?{" "}
              <Link
                href="/signup"
                className="font-bold text-emerald-600 hover:text-emerald-700 underline"
              >
                Register here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-teal-50/30 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
