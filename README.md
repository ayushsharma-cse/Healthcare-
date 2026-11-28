# HealthCare+

A full-stack hospital appointment platform. Patients find nearby hospitals, book in-person or video consultations, pay online, and receive confirmations and digital prescriptions by email. Hospitals, doctors and platform admins each get their own portal.

## Features

- **Patients** – sign up / log in (email + password, Google, GitHub), find hospitals near you on a map, book appointments by department and time slot, pay with Razorpay, view bookings on a dashboard, chat with an AI health assistant.
- **Video consultations** – one-to-one video calls between patient and doctor (LiveKit).
- **Doctors** – workspace with today's appointments, consultation timer, digital prescriptions emailed to the patient, brain-tumour MRI prediction (requires a separate ML server).
- **Hospital admins** – manage doctors, staff, services (with prices), time slots and appointments for their hospital.
- **Super admin** – review and approve/reject hospital and ambulance registrations.
- **Ambulances** – ambulance registration and listing.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript |
| UI | Tailwind CSS 4, shadcn/ui (Radix), Framer Motion, Lucide icons |
| Database | MongoDB via Prisma ORM |
| Auth | NextAuth (JWT sessions; Credentials, Google, GitHub) |
| Payments | Razorpay |
| Email | Nodemailer (Gmail) |
| Maps | Leaflet / React-Leaflet |
| Video | LiveKit (LiveKit Cloud or self-hosted) |
| AI | Google Gemini (chatbot), external Python service (tumour prediction) |

## Project structure

```
app/
  (pages)/          UI routes: login, signup, dashboard, appointments/…, chat,
                    consultation, doctor/workspace, HospitalAdminPanel,
                    super-admin, ambulances, hospitals-near-me, policies…
  api/              REST endpoints (auth, appointments, payment, admin,
                    doctor, hospitals, ambulances, super-admin, public)
  services/         Marketing pages for each service
components/         Feature components + components/ui (shadcn)
lib/                auth.ts (NextAuth config), prisma.ts, mail.ts, utils.ts
backend/services/   Razorpay, slot, hospital and ambulance helpers
database/, frontend/  Barrel re-exports of lib/ and components/
prisma/             schema.prisma, migrations, seed script
middleware.ts       Role-based route protection
```

## User roles

`PATIENT` · `AGENT` · `DOCTOR` · `HOSPITAL_STAFF` · `HOSPITAL_ADMIN` · `SUPER_ADMIN`

Protected routes (enforced in `middleware.ts`):

| Route | Allowed roles |
|---|---|
| `/dashboard`, `/appointments/checkout` | any logged-in user |
| `/doctor/workspace` | DOCTOR, SUPER_ADMIN |
| `/HospitalAdminPanel` | HOSPITAL_ADMIN, SUPER_ADMIN |
| `/super-admin` | SUPER_ADMIN |

## Booking flow

1. Patient picks hospital → department → slot (`/appointments/hospitals/...`).
2. `POST /api/appointments/create` creates a Razorpay order and a `PENDING` appointment, and locks the slot.
3. Patient pays in the Razorpay checkout.
4. `POST /api/payment/verify` checks the signature, marks the appointment `CONFIRMED` / `PAID`, and emails a receipt (or a video link for video consultations).

## Video consultations

Every paid `VIDEO_CALL` appointment gets its own private room at `/consultation/<appointmentId>`.

1. **Slots belong to doctors.** Hospital admins create time slots for a specific doctor in the admin panel. Video consultations can only be booked on a doctor's slot; the server takes the doctor and timings from the slot itself (`/api/appointments/create`, `/api/payment/initiate`).
2. **Link.** After payment, `/api/payment/verify` stores `videoLink = NEXT_PUBLIC_BASE_URL/consultation/<id>` and emails it to the patient. It is also on the confirmation page and dashboard.
3. **Access check.** The room page calls `GET /api/consultation/<id>/token`. The server only issues a LiveKit token if the user is logged in, is the appointment's patient or its assigned doctor, the appointment is a paid, non-cancelled video call, and the time is between 15 minutes before the slot and 30 minutes after it ends.
4. **Token.** A short-lived LiveKit access token for that one room is generated on the server in `backend/services/livekit.service.ts`. The API secret never reaches the browser.
5. **Call UI.** `components/videocalling.tsx` uses LiveKit's prebuilt `VideoConference` (camera/mic toggles, screen share, chat, leave).
6. **Doctor side.** In `/doctor/workspace`, video appointments show a *Video* badge. *Begin Video Call* starts the consultation timer and opens the call in a new tab; *Finish & Write E-Rx* ends it and sends the prescription.

### Running LiveKit locally (no account needed)

1. Download `livekit-server` for your OS from the [LiveKit releases page](https://github.com/livekit/livekit/releases) (Windows: `livekit_<version>_windows_amd64.zip`; macOS: `brew install livekit`).
2. Start it in dev mode: `livekit-server --dev` – it listens on `ws://localhost:7880` with the key `devkey` and secret `secret`.
3. Put the matching values in `.env.local` (see above) and run `npm run dev`.

### Demo room (no login or database)

With `VIDEO_DEMO_MODE=true` (development only), open **`http://localhost:3000/consultation/demo`** in two browser windows, join one as *Patient* and one as *Doctor*, and you are in a live call. The demo skips all appointment checks, so it is automatically disabled when `NODE_ENV=production`.

### Deploying

Vercel (or any serverless host) cannot run the LiveKit media server itself. Use either:

- **LiveKit Cloud** (free tier) – create a project at [cloud.livekit.io](https://cloud.livekit.io) and set `LIVEKIT_URL=wss://<project>.livekit.cloud`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`. No code changes.
- **Self-hosted** – run `livekit-server` on a VPS with a public IP, a domain with TLS, and UDP ports open (see LiveKit's deployment docs).

## Getting started

### Prerequisites

- Node.js 18+
- A MongoDB database (MongoDB Atlas works; Prisma needs a replica set, which Atlas provides)
- Razorpay test keys, a Gmail app password, a Gemini API key, a LiveKit Cloud project or local LiveKit server (for the features that use them)

### 1. Install

```bash
git clone https://github.com/ayushsharma-cse/Healthcare-.git
cd Healthcare-
npm install          # also runs `prisma generate`
```

### 2. Configure environment

Create a `.env` file in the project root:

```env
# Database
DATABASE_URL="mongodb+srv://<user>:<password>@<cluster>/<db>?retryWrites=true&w=majority"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="<random string>"

# Optional OAuth providers (enabled only when set)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GITHUB_ID=""
GITHUB_SECRET=""

# App URLs
NEXT_PUBLIC_BASE_URL="http://localhost:3000"
BASEURL="http://localhost:3000"

# Razorpay
RAZORPAY_KEY_ID=""
RAZORPAY_KEY_SECRET=""
NEXT_PUBLIC_RAZORPAY_KEY_ID=""

# Email (Gmail app password)
EMAIL_USER=""
EMAIL_PASS=""

# AI chatbot
NEXT_PUBLIC_GEMINI_API_KEY=""

# Video calling (LiveKit) – server-side only, never prefix with NEXT_PUBLIC_
LIVEKIT_URL="ws://localhost:7880"      # or wss://<project>.livekit.cloud
LIVEKIT_API_KEY="devkey"
LIVEKIT_API_SECRET="secret"

# Optional: enables /consultation/demo (no login/database). Ignored in production.
VIDEO_DEMO_MODE="true"

# Passcode required to sign up as a hospital admin
HOSPITAL_ADMIN_PASSCODE=""
```

If email credentials are missing, OTPs are printed to the server console.

### 3. Set up the database

```bash
npm run db:push      # sync Prisma schema to MongoDB
npm run db:seed      # optional: load seed hospitals, services, slots
```

### 4. Run

```bash
npm run dev          # http://localhost:3000
```

Production build: `npm run build && npm start`.

### Optional: brain-tumour prediction

The doctor workspace sends MRI images to `http://127.0.0.1:8000/predict`. That ML service is **not** part of this repository and must be run separately.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run lint` | Lint |
| `npm run db:push` | Push Prisma schema to the database |
| `npm run db:seed` | Seed the database |

## API overview

| Area | Endpoints |
|---|---|
| Auth | `/api/auth/[...nextauth]`, `/api/auth/register`, `/api/auth/otp`, `/api/auth/verify-otp` |
| Appointments | `/api/appointments`, `/api/appointments/create`, `/api/appointments/[id]` |
| Payment | `/api/payment/initiate`, `/api/payment/verify` |
| Hospitals | `/api/hospitals`, `/api/hospitals/nearby`, `/api/hospitals/[id]/departments`, `/api/hospital/register` |
| Slots | `/api/departments/[id]/slots` |
| Hospital admin | `/api/admin/appointments`, `/api/admin/doctors`, `/api/admin/services`, `/api/admin/slots`, `/api/admin/staff` |
| Doctor | `/api/doctor/workspace/appointments`, `/api/doctor/workspace/[appointmentId]/timer`, `/api/doctor/workspace/[appointmentId]/prescription` |
| Super admin | `/api/super-admin`, `/api/super-admin/ambulances` |
| Public | `/api/public/data`, `/api/ambulances` |
