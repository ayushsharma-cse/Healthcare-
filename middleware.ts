import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server"; 

export default withAuth(
  function middleware(req) {
    const token = req.nextauth?.token;
    const { pathname } = req.nextUrl;

    // 1. Hospital Admin Portal
    if (pathname.startsWith("/HospitalAdminPanel") || pathname.startsWith("/hospital-admin")) {
      if (!token || (token.role !== "HOSPITAL_ADMIN" && token.role !== "SUPER_ADMIN")) {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
    }

    // 2. Doctor Workspace
    if (pathname.startsWith("/doctor/workspace")) {
      if (!token || (token.role !== "DOCTOR" && token.role !== "SUPER_ADMIN")) {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
    }

    // 3. Super Admin Dashboard
    if (pathname.startsWith("/super-admin") || pathname.startsWith("/admin")) {
      if (!token || token.role !== "SUPER_ADMIN") {
        return NextResponse.redirect(new URL("/unauthorized", req.url));
      }
    }

    // 4. Appointment Checkout (Requires authentication)
    if (pathname.startsWith("/appointments/checkout")) {
      if (!token) {
        return NextResponse.redirect(new URL(`/login?callbackUrl=${encodeURIComponent(pathname)}`, req.url));
      }
    }

    // 5. Citizen Dashboard (Requires authentication)
    if (pathname.startsWith("/dashboard")) {
      if (!token) {
        return NextResponse.redirect(new URL(`/login?callbackUrl=${encodeURIComponent(pathname)}`, req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    pages: {
      signIn: "/login",
    },
  }
);

export const config = {
  matcher: [
    "/HospitalAdminPanel/:path*",
    "/hospital-admin/:path*",
    "/doctor/workspace/:path*",
    "/admin/:path*",
    "/super-admin/:path*",
    "/appointments/checkout/:path*",
    "/dashboard/:path*",
  ],
};
