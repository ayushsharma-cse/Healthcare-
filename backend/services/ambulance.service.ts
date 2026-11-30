import prisma from '@/lib/prisma';
import { VehicleCategory } from '@prisma/client';

export interface AmbulanceFilterParams {
  region?: string;
  category?: VehicleCategory;
  isAvailable?: boolean;
  hospitalId?: string;
  search?: string;
}

export interface CreateAmbulanceDTO {
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  region: string;
  baseCity?: string;
  category?: VehicleCategory;
  vehicleModel?: string;
  driverLicenseUrl?: string;
  vehicleRcUrl?: string;
  insuranceUrl?: string;
  hospitalId?: string | null;
  isPhoneVerified?: boolean;
}

// In-memory vehicle storage fallback for local development without active database
declare global {
  var __memoryAmbulances: any[] | undefined;
}

if (!global.__memoryAmbulances) {
  global.__memoryAmbulances = [];
} else {
  // Purge any mock dummy vehicles that were previously initialized
  global.__memoryAmbulances = global.__memoryAmbulances.filter(
    (v) => !v.id?.startsWith("mock-amb-")
  );
}

export async function getAmbulances(params: AmbulanceFilterParams = {}) {
  const { region, category, isAvailable, hospitalId, search } = params;

  const filterList = (rawList: any[]) => {
    let list = rawList.filter((v) => v.status === 'APPROVED');

    if (category) {
      list = list.filter((v) => v.category === category);
    }
    if (typeof isAvailable === 'boolean') {
      list = list.filter((v) => v.isAvailable === isAvailable);
    }
    if (hospitalId) {
      list = list.filter((v) => v.hospitalId === hospitalId);
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (v) =>
          v.region?.toLowerCase().includes(q) ||
          v.baseCity?.toLowerCase().includes(q) ||
          v.driverName?.toLowerCase().includes(q) ||
          v.vehicleModel?.toLowerCase().includes(q)
      );
    } else if (region) {
      const q = region.toLowerCase();
      list = list.filter(
        (v) => v.region?.toLowerCase().includes(q) || v.baseCity?.toLowerCase().includes(q)
      );
    }

    return list;
  };

  const memApproved = filterList(global.__memoryAmbulances || []);

  try {
    const dbVehicles = await prisma.ambulance.findMany({
      where: {
        status: 'APPROVED',
        category: category || undefined,
        isAvailable: isAvailable,
        hospitalId: hospitalId,
        OR: search
          ? [
              { region: { contains: search, mode: 'insensitive' } },
              { baseCity: { contains: search, mode: 'insensitive' } },
              { driverName: { contains: search, mode: 'insensitive' } },
              { vehicleModel: { contains: search, mode: 'insensitive' } },
            ]
          : region
          ? [
              { region: { contains: region, mode: 'insensitive' } },
              { baseCity: { contains: region, mode: 'insensitive' } },
            ]
          : undefined,
      },
      include: {
        hospital: { select: { id: true, name: true, city: true, phone: true } },
      },
      orderBy: [{ isAvailable: 'desc' }, { updatedAt: 'desc' }],
    });

    // Merge in-memory approved vehicles with DB vehicles (deduplicated by licensePlate)
    const dbPlates = new Set(dbVehicles.map((v) => v.licensePlate));
    const unpersisted = memApproved.filter((v) => !dbPlates.has(v.licensePlate));

    return [...unpersisted, ...dbVehicles];
  } catch (error) {
    console.warn('[Database Fallback] Falling back to in-memory vehicle directory:', (error as any)?.message);
    return memApproved;
  }
}

export async function createAmbulance(dto: CreateAmbulanceDTO) {
  const plate = String(dto.licensePlate).trim().toUpperCase();

  try {
    // Check duplicate license plate in DB
    const existing = await prisma.ambulance.findUnique({
      where: { licensePlate: plate },
    });

    if (existing) {
      throw new Error('A vehicle with this license plate number is already registered.');
    }

    return await prisma.ambulance.create({
      data: {
        driverName: String(dto.driverName).trim(),
        licensePlate: plate,
        contactNumber: String(dto.contactNumber).trim(),
        region: String(dto.region).trim(),
        baseCity: dto.baseCity ? String(dto.baseCity).trim() : null,
        category: dto.category || 'AMBULANCE_BLS',
        vehicleModel: dto.vehicleModel ? String(dto.vehicleModel).trim() : null,
        driverLicenseUrl: dto.driverLicenseUrl ? String(dto.driverLicenseUrl).trim() : null,
        vehicleRcUrl: dto.vehicleRcUrl ? String(dto.vehicleRcUrl).trim() : null,
        insuranceUrl: dto.insuranceUrl ? String(dto.insuranceUrl).trim() : null,
        hospitalId: dto.hospitalId || null,
        isPhoneVerified: Boolean(dto.isPhoneVerified),
        isAvailable: true,
        status: 'PENDING_REVIEW',
      },
    });
  } catch (error: any) {
    // If it's a known validation error (duplicate plate), rethrow directly
    if (error.message && error.message.includes('already registered')) {
      throw error;
    }

    console.warn('[Database Fallback] Falling back to in-memory vehicle store for registration:', error.message);
    const inMemoryList = global.__memoryAmbulances || [];

    const existingMem = inMemoryList.find((v) => v.licensePlate === plate);
    if (existingMem) {
      throw new Error('A vehicle with this license plate number is already registered.');
    }

    const newVehicle = {
      id: `mem-amb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      driverName: String(dto.driverName).trim(),
      licensePlate: plate,
      contactNumber: String(dto.contactNumber).trim(),
      region: String(dto.region).trim(),
      baseCity: dto.baseCity ? String(dto.baseCity).trim() : null,
      category: dto.category || 'AMBULANCE_BLS',
      vehicleModel: dto.vehicleModel ? String(dto.vehicleModel).trim() : null,
      driverLicenseUrl: dto.driverLicenseUrl ? String(dto.driverLicenseUrl).trim() : null,
      vehicleRcUrl: dto.vehicleRcUrl ? String(dto.vehicleRcUrl).trim() : null,
      insuranceUrl: dto.insuranceUrl ? String(dto.insuranceUrl).trim() : null,
      hospitalId: dto.hospitalId || null,
      isPhoneVerified: Boolean(dto.isPhoneVerified),
      isAvailable: true,
      status: 'PENDING_REVIEW',
      createdAt: new Date(),
      updatedAt: new Date(),
      hospital: null,
    };

    inMemoryList.unshift(newVehicle);
    global.__memoryAmbulances = inMemoryList;

    return newVehicle;
  }
}
