import prisma from '@/lib/prisma';

export async function getSlotsByServiceAndDate(serviceId: string, dateStr: string) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    select: { hospitalId: true },
  });

  if (!service) {
    return null;
  }

  const startDate = new Date(dateStr);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = new Date(dateStr);
  endDate.setUTCHours(23, 59, 59, 999);

  // Fetch doctors for this hospital
  const doctors = await prisma.doctor.findMany({
    where: { hospitalId: service.hospitalId },
    select: { id: true, name: true, specialty: true },
  });

  // Fetch slots for this hospital on the given date
  const slots = await prisma.timeSlot.findMany({
    where: {
      hospitalId: service.hospitalId,
      startTime: {
        gte: startDate,
        lt: endDate,
      },
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
      isBooked: true,
      doctorId: true,
    },
    orderBy: { startTime: 'asc' },
  });

  return { doctors, slots };
}
