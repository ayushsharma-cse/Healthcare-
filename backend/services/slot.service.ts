import prisma from '@/lib/prisma';

export async function getSlotsByServiceAndDate(serviceId: string, dateStr: string) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    select: { hospitalId: true },
  });

  if (!service) {
    return null;
  }

  // Cover full day in both UTC and IST
  const startDate = new Date(`${dateStr}T00:00:00.000Z`);
  const endDate = new Date(`${dateStr}T23:59:59.999Z`);
  const searchStart = new Date(startDate.getTime() - 6 * 3600 * 1000);
  const searchEnd = new Date(endDate.getTime() + 6 * 3600 * 1000);

  // Fetch doctors for this hospital
  const doctors = await prisma.doctor.findMany({
    where: { hospitalId: service.hospitalId },
    select: { id: true, name: true, specialty: true },
  });

  // Fetch existing slots for this hospital on the given date
  let slots = await prisma.timeSlot.findMany({
    where: {
      hospitalId: service.hospitalId,
      startTime: {
        gte: searchStart,
        lte: searchEnd,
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

  // If no slots exist for this date, automatically generate standard OPD slots
  if (slots.length === 0) {
    const slotTimes = [
      "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
      "12:00", "12:30", "14:00", "14:30", "15:00", "15:30",
      "16:00", "16:30"
    ];

    const slotsToCreate: Array<{
      hospitalId: string;
      doctorId: string | null;
      startTime: Date;
      endTime: Date;
      isBooked: boolean;
    }> = [];

    // If doctors exist, create slots for each doctor (up to 4) plus general OPD
    const doctorTargets: Array<string | null> = doctors.length > 0 
      ? [null, ...doctors.slice(0, 3).map((d) => d.id)] 
      : [null];

    for (const docId of doctorTargets) {
      for (const t of slotTimes) {
        const start = new Date(`${dateStr}T${t}:00+05:30`);
        const end = new Date(start.getTime() + 30 * 60 * 1000);
        slotsToCreate.push({
          hospitalId: service.hospitalId,
          doctorId: docId,
          startTime: start,
          endTime: end,
          isBooked: false,
        });
      }
    }

    try {
      await prisma.timeSlot.createMany({
        data: slotsToCreate,
      });

      // Refetch generated slots
      slots = await prisma.timeSlot.findMany({
        where: {
          hospitalId: service.hospitalId,
          startTime: {
            gte: searchStart,
            lte: searchEnd,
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
    } catch (createErr) {
      console.error("Error creating default slots:", createErr);
    }
  }

  return { doctors, slots };
}

