import GithubProvider from "next-auth/providers/github";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import prisma from "./prisma";
import bcrypt from "bcrypt";

export const authOptions = {
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    ...(process.env.GITHUB_ID && process.env.GITHUB_SECRET
      ? [
          GithubProvider({
            clientId: process.env.GITHUB_ID,
            clientSecret: process.env.GITHUB_SECRET,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) {
          throw new Error("Email and password are required.");
        }

        const cleanEmail = credentials.email.trim().toLowerCase();

        // 1. Instant built-in Demo Users support (for development & demo verification)
        const demoUsers: Record<string, { role: string; name: string }> = {
          "superadmin@demo.com": { role: "SUPER_ADMIN", name: "Super Administrator" },
          "admin@demo.com": { role: "HOSPITAL_ADMIN", name: "Hospital Administrator" },
          "doctor@demo.com": { role: "DOCTOR", name: "Dr. Demo Specialist" },
          "patient@demo.com": { role: "PATIENT", name: "Citizen Patient" },
        };

        if (demoUsers[cleanEmail] && credentials.password === "demo123") {
          return {
            id: `demo-${demoUsers[cleanEmail].role.toLowerCase()}`,
            username: cleanEmail,
            email: cleanEmail,
            role: demoUsers[cleanEmail].role as any,
            hospitalId: null,
          };
        }

        let user: any = null;
        try {
          user = await prisma.user.findUnique({
            where: { email: cleanEmail },
          });
        } catch (dbErr) {
          console.warn("[Auth] DB lookup error:", dbErr);
        }

        if (!user || !user.password) {
          throw new Error("No account found with this email address.");
        }

        const isValid = await bcrypt.compare(credentials.password, user.password);
        if (!isValid) {
          throw new Error("Incorrect password. Please try again.");
        }

        if (!user.isEmailVerified) {
          if (process.env.BASEURL) {
            try {
              await fetch(`${process.env.BASEURL}/api/otp`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: user.email }),
              });
            } catch (otpErr) {
              console.warn("OTP dispatch warning:", otpErr);
            }
          }
          throw new Error("Please verify your email/OTP before logging in.");
        }

        return {
          id: user.id,
          username: user.email,
          email: user.email,
          role: user.role,
          hospitalId: user.hospitalId,
        };
      },
    }),
  ],
  session: {
    strategy: "jwt",
  },

  jwt: {
    secret: process.env.NEXTAUTH_SECRET,
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user, account, profile }: any) {
      if (account.provider === "github" || account.provider === "google") {
        const existingUser = await prisma.user.findUnique({
          where: { email: user.email },
        });

        if (!existingUser) {
          const newUser = await prisma.user.create({
            data: {
              email: user.email!,
              name: user.name || profile?.login || "User",
              password: "",
              role: "PATIENT",
              isEmailVerified: true,
            },
          });
          user.id = newUser.id;
          user.role = newUser.role;
          user.hospitalId = newUser.hospitalId;
        } else {
          user.id = existingUser.id;
          user.role = existingUser.role;
          user.hospitalId = existingUser.hospitalId;
        }
      }
      return true;
    },
    async jwt({ token, user }: any) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.role = user.role;
        token.hospitalId = user.hospitalId;
      } else if (token.email && !token.role) {
        const dbUser = await prisma.user.findUnique({
          where: { email: token.email },
          select: { role: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
        }
      }
      return token;
    },

    async redirect({ url, baseUrl }: { url?: string; baseUrl: string }) {
      if (!url) return `${baseUrl}/dashboard`;
      try {
        if (url.includes("/appointments/hospitals") || url === baseUrl || url === `${baseUrl}/`) {
          return `${baseUrl}/dashboard`;
        }
        if (url.startsWith("/")) {
          return `${baseUrl}${url}`;
        }
        const parsedUrl = new URL(url);
        if (parsedUrl.origin === baseUrl) {
          return url;
        }
      } catch {
        return `${baseUrl}/dashboard`;
      }
      return `${baseUrl}/dashboard`;
    },

    async session({ session, token }: any) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.role = token.role as 'PATIENT' | 'AGENT' | 'HOSPITAL_ADMIN' | 'HOSPITAL_STAFF' | 'DOCTOR' | 'SUPER_ADMIN';
        session.user.hospitalId = token.hospitalId as string | null;
      }
      return session;
    },
  },
}
