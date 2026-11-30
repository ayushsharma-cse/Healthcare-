import prisma from "@/lib/prisma";
import { AmbulanceType, AmbulanceBookingStatus, EmergencySeverity } from "@prisma/client";
import { calculateDistanceKm } from "./hospital.service";

export interface AmbulanceFilterParams {
  region?: string;
  isAvailable?: boolean;
  hospitalId?: string;
  type?: AmbulanceType;
  status?: string;
}

export interface CreateAmbulanceDTO {
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  region: string;
  type?: AmbulanceType;
  vehicleModel?: string;
  equipment?: string[];
  drivingLicenseNumber?: string;
  drivingLicenseUrl?: string;
  rcDocumentUrl?: string;
  vehiclePhotoUrl?: string;
  hospitalId?: string | null;
  currentLat?: number;
  currentLng?: number;
}

export interface CreateBookingDTO {
  patientId?: string;
  patientName: string;
  patientPhone: string;
  emergencyContact?: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationHospital?: string;
  destinationLat?: number;
  destinationLng?: number;
  emergencyType: string;
  severity?: EmergencySeverity;
  patientNotes?: string;
  ambulanceType?: AmbulanceType;
}

export async function getAmbulances(params: AmbulanceFilterParams = {}) {
  const { region, isAvailable, hospitalId, type, status } = params;

  const whereClause: any = {
    region: region ? { contains: region, mode: "insensitive" } : undefined,
    isAvailable: isAvailable,
    hospitalId: hospitalId,
    type: type,
  };

  if (status && status !== "ALL") {
    whereClause.status = status;
  } else if (!status) {
    // Show both APPROVED and PENDING_REVIEW in the fleet directory
    whereClause.status = { in: ["APPROVED", "PENDING_REVIEW"] };
  }

  return prisma.ambulance.findMany({
    where: whereClause,
    select: {
      id: true,
      driverName: true,
      licensePlate: true,
      contactNumber: true,
      region: true,
      type: true,
      vehicleModel: true,
      equipment: true,
      isAvailable: true,
      status: true,
      isVerified: true,
      currentLat: true,
      currentLng: true,
      hospitalId: true,
      hospital: { select: { id: true, name: true, city: true, phone: true } },
      createdAt: true,
      updatedAt: true,
    },
    orderBy: [
      { status: "asc" }, // "APPROVED" appears first
      { isAvailable: "desc" },
      { updatedAt: "desc" },
    ],
  });
}

export async function createAmbulance(dto: CreateAmbulanceDTO) {
  const plate = String(dto.licensePlate).trim().toUpperCase();

  return prisma.ambulance.create({
    data: {
      driverName: String(dto.driverName).trim(),
      licensePlate: plate,
      contactNumber: String(dto.contactNumber).trim(),
      region: String(dto.region).trim(),
      type: dto.type || AmbulanceType.BASIC_LIFE_SUPPORT,
      vehicleModel: dto.vehicleModel || "Standard Ambulance",
      equipment: dto.equipment || ["Oxygen Cylinder", "Stretcher", "First Aid Kit"],
      drivingLicenseNumber: dto.drivingLicenseNumber || null,
      drivingLicenseUrl: dto.drivingLicenseUrl || null,
      rcDocumentUrl: dto.rcDocumentUrl || null,
      vehiclePhotoUrl: dto.vehiclePhotoUrl || null,
      hospitalId: dto.hospitalId || null,
      currentLat: dto.currentLat || null,
      currentLng: dto.currentLng || null,
      isAvailable: true,
      status: "PENDING_REVIEW",
    },
  });
}

export async function findNearestAvailableAmbulance(
  pickupLat: number,
  pickupLng: number,
  type?: AmbulanceType
) {
  const availableAmbulances = await prisma.ambulance.findMany({
    where: {
      status: "APPROVED",
      isAvailable: true,
      ...(type ? { type } : {}),
    },
    include: {
      hospital: { select: { id: true, name: true, phone: true } },
    },
  });

  if (!availableAmbulances.length) return null;

  const withDistances = availableAmbulances.map((amb) => {
    // If ambulance has current GPS coordinates, calculate real distance
    if (amb.currentLat && amb.currentLng) {
      const distance = calculateDistanceKm(pickupLat, pickupLng, amb.currentLat, amb.currentLng);
      return { ambulance: amb, distance };
    }
    // Fallback: estimate 4.5km if GPS not yet reported
    return { ambulance: amb, distance: 4.5 };
  });

  withDistances.sort((a, b) => a.distance - b.distance);
  return withDistances[0];
}

export async function createAmbulanceBooking(dto: CreateBookingDTO) {
  // Generate random human-readable code e.g. AMB-2026-4819
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const bookingCode = `AMB-${new Date().getFullYear()}-${randomDigits}`;

  // Find nearest available ambulance
  const nearestResult = await findNearestAvailableAmbulance(
    dto.pickupLat,
    dto.pickupLng,
    dto.ambulanceType
  );

  const assignedAmbulance = nearestResult?.ambulance;
  const distance = nearestResult?.distance ?? 5;
  // Estimated arrival time: ~2.5 mins per km, minimum 4 mins
  const etaMinutes = Math.max(4, Math.round(distance * 2.5));

  const booking = await prisma.ambulanceBooking.create({
    data: {
      bookingCode,
      patientId: dto.patientId || null,
      patientName: dto.patientName,
      patientPhone: dto.patientPhone,
      emergencyContact: dto.emergencyContact || null,
      pickupAddress: dto.pickupAddress,
      pickupLat: dto.pickupLat,
      pickupLng: dto.pickupLng,
      destinationHospital: dto.destinationHospital || null,
      destinationLat: dto.destinationLat || null,
      destinationLng: dto.destinationLng || null,
      emergencyType: dto.emergencyType,
      severity: dto.severity || EmergencySeverity.HIGH,
      patientNotes: dto.patientNotes || null,
      status: assignedAmbulance
        ? AmbulanceBookingStatus.ASSIGNED
        : AmbulanceBookingStatus.REQUESTED,
      ambulanceId: assignedAmbulance?.id || null,
      isFreeService: true,
      fare: 0.0,
      paymentStatus: "FREE",
      etaMinutes: etaMinutes,
    },
    include: {
      ambulance: {
        include: {
          hospital: { select: { id: true, name: true, phone: true } },
        },
      },
    },
  });

  // If assigned, mark the ambulance as busy
  if (assignedAmbulance) {
    await prisma.ambulance.update({
      where: { id: assignedAmbulance.id },
      data: { isAvailable: false },
    });
  }

  return booking;
}

export async function getAmbulanceBookingById(idOrCode: string) {
  return prisma.ambulanceBooking.findFirst({
    where: {
      OR: [{ id: idOrCode }, { bookingCode: idOrCode }],
    },
    include: {
      ambulance: {
        include: {
          hospital: { select: { id: true, name: true, phone: true } },
        },
      },
      patient: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
}

export async function updateAmbulanceBookingStatus(
  id: string,
  status: AmbulanceBookingStatus,
  cancellationReason?: string
) {
  const existing = await prisma.ambulanceBooking.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new Error("Booking not found");
  }

  const updated = await prisma.ambulanceBooking.update({
    where: { id },
    data: {
      status,
      cancellationReason: cancellationReason || existing.cancellationReason,
    },
    include: {
      ambulance: true,
    },
  });

  // If booking is completed or cancelled, free up the ambulance
  if (
    existing.ambulanceId &&
    (status === AmbulanceBookingStatus.COMPLETED ||
      status === AmbulanceBookingStatus.CANCELLED)
  ) {
    await prisma.ambulance.update({
      where: { id: existing.ambulanceId },
      data: { isAvailable: true },
    });
  }

  return updated;
}

export async function updateAmbulanceLocation(ambulanceId: string, lat: number, lng: number) {
  return prisma.ambulance.update({
    where: { id: ambulanceId },
    data: {
      currentLat: lat,
      currentLng: lng,
    },
  });
}
