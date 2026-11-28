import prisma from '@/lib/prisma';

export interface AmbulanceFilterParams {
  region?: string;
  isAvailable?: boolean;
  hospitalId?: string;
}

export interface CreateAmbulanceDTO {
  driverName: string;
  licensePlate: string;
  contactNumber: string;
  region: string;
  hospitalId?: string | null;
}

export async function getAmbulances(params: AmbulanceFilterParams = {}) {
  const { region, isAvailable, hospitalId } = params;

  return prisma.ambulance.findMany({
    where: {
      status: 'APPROVED',
      region: region ? { contains: region, mode: 'insensitive' } : undefined,
      isAvailable: isAvailable,
      hospitalId: hospitalId,
    },
    include: {
      hospital: { select: { id: true, name: true, city: true, phone: true } },
    },
    orderBy: [{ isAvailable: 'desc' }, { updatedAt: 'desc' }],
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
      hospitalId: dto.hospitalId || null,
      isAvailable: true,
    },
  });
}
