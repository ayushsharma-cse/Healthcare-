import prisma from '@/lib/prisma';
import { HospitalStatus } from '@prisma/client';

export interface NearbyQueryParams {
  userLat?: number | null;
  userLng?: number | null;
  maxRadius?: number | null;
  governmentOnly?: boolean;
}

export interface HospitalWithDistance {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  emergencyServices: boolean;
  isGovernment: boolean;
  latitude: number | null;
  longitude: number | null;
  distance: number | null;
  specialties: string[];
}

/**
 * Great-circle distance using Haversine formula (km)
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Fetch nearby hospitals enriched with distance and specialties
 */
export async function getNearbyHospitals({
  userLat = null,
  userLng = null,
  maxRadius = null,
  governmentOnly = true,
}: NearbyQueryParams = {}): Promise<HospitalWithDistance[]> {
  const whereClause: any = {
    status: HospitalStatus.APPROVED,
  };

  if (governmentOnly) {
    whereClause.isGovernment = true;
  }

  const hospitals = await prisma.hospital.findMany({
    where: whereClause,
    select: {
      id: true,
      name: true,
      address: true,
      city: true,
      phone: true,
      emergencyServices: true,
      isGovernment: true,
      latitude: true,
      longitude: true,
      services: {
        select: {
          name: true,
        },
      },
    },
  });

  let results: HospitalWithDistance[] = hospitals.map((hospital) => {
    let distance: number | null = null;
    if (
      userLat !== null &&
      userLng !== null &&
      hospital.latitude !== null &&
      hospital.longitude !== null
    ) {
      distance = calculateDistanceKm(
        userLat,
        userLng,
        hospital.latitude,
        hospital.longitude
      );
    }

    const specialties = Array.from(
      new Set(hospital.services.map((s) => s.name.split(' - ')[0].trim()))
    );

    return {
      id: hospital.id,
      name: hospital.name,
      address: hospital.address,
      city: hospital.city,
      phone: hospital.phone,
      emergencyServices: hospital.emergencyServices,
      isGovernment: hospital.isGovernment,
      latitude: hospital.latitude,
      longitude: hospital.longitude,
      distance,
      specialties,
    };
  });

  // Filter by radius and sort nearest-first if coordinates provided
  if (userLat !== null && userLng !== null) {
    if (maxRadius !== null && !isNaN(maxRadius) && maxRadius > 0) {
      results = results.filter(
        (h) => h.distance !== null && h.distance <= maxRadius
      );
    }

    results.sort((a, b) => {
      if (a.distance === null) return 1;
      if (b.distance === null) return -1;
      return a.distance - b.distance;
    });
  }

  return results;
}

/**
 * Fetch all approved hospitals with specialties
 */
export async function getAllApprovedHospitals() {
  const hospitals = await prisma.hospital.findMany({
    where: { status: HospitalStatus.APPROVED },
    select: {
      id: true,
      name: true,
      address: true,
      city: true,
      latitude: true,
      longitude: true,
      phone: true,
      emergencyServices: true,
      isGovernment: true,
      services: {
        select: {
          name: true,
        },
      },
    },
  });

  return hospitals.map((hospital) => ({
    ...hospital,
    specialties: Array.from(new Set(hospital.services.map((s) => s.name))),
  }));
}

/**
 * Fetch services/departments for a given hospital
 */
export async function getHospitalDepartments(hospitalId: string) {
  return prisma.service.findMany({
    where: { hospitalId },
    select: {
      id: true,
      name: true,
      price: true,
    },
  });
}
