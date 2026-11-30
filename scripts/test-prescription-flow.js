// scripts/test-prescription-flow.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function runTest() {
  console.log("=== STARTING DIGITAL PRESCRIPTION DATABASE TEST ===\n");

  try {
    const doctor = await prisma.doctor.findFirst();
    if (!doctor) {
      console.log("No doctor found in database.");
      return;
    }

    console.log("1. Finding or assigning doctor to appointment...");
    let appointment = await prisma.appointment.findFirst({
      where: { doctorId: { not: null } },
      include: {
        patient: true,
        doctor: true,
        hospital: true,
      },
    });

    if (!appointment) {
      // Pick first appointment and link doctor
      const anyApt = await prisma.appointment.findFirst();
      if (!anyApt) {
        console.log("No appointments found.");
        return;
      }
      appointment = await prisma.appointment.update({
        where: { id: anyApt.id },
        data: { doctorId: doctor.id, status: "COMPLETED" },
        include: { patient: true, doctor: true, hospital: true },
      });
    }

    console.log("   Appointment ID:", appointment.id);
    console.log("   Patient:", appointment.patient?.name);
    console.log("   Doctor: Dr.", appointment.doctor?.name);

    // 2. Create Prescription
    let prescription = await prisma.prescription.findUnique({
      where: { appointmentId: appointment.id },
    });

    if (!prescription) {
      console.log("\n2. Creating Digital Prescription in MongoDB Atlas...");
      prescription = await prisma.prescription.create({
        data: {
          appointment: { connect: { id: appointment.id } },
          patient: { connect: { id: appointment.patientId } },
          doctor: { connect: { id: appointment.doctorId } },
          medications: [
            {
              name: "Tab. Paracetamol 650mg (Dolo 650)",
              dosage: "1 Tablet",
              frequency: "1-0-1 (After Meals)",
              duration: "3 Days",
              instructions: "Take when fever exceeds 100°F",
            },
            {
              name: "Cap. Amoxicillin & Clavulanate 625mg",
              dosage: "1 Capsule",
              frequency: "1-0-1 (Morning & Night)",
              duration: "5 Days",
              instructions: "Complete full antibiotic course",
            },
            {
              name: "Syp. Ascoril-D Cough Formula",
              dosage: "10ml (2 Teaspoons)",
              frequency: "0-0-1 (Bedtime)",
              duration: "5 Days",
              instructions: "Do not drink cold water after syrup",
            },
          ],
          notes: "Advised warm saline gargles thrice daily. Drink plenty of warm water. Avoid dust & cold weather. Review in 5 days if cough persists.",
        },
      });
      console.log("   ✅ Saved to MongoDB Atlas successfully! ID:", prescription.id);
    } else {
      console.log("\n2. Existing Prescription Found ID:", prescription.id);
    }

    // 3. Test API Query
    console.log("\n3. Testing Query Retrieval with all Relations (Hospital, Doctor, Patient)...");
    const result = await prisma.prescription.findFirst({
      where: {
        OR: [{ id: prescription.id }, { appointmentId: appointment.id }],
      },
      include: {
        patient: { select: { id: true, name: true, email: true, phone: true } },
        doctor: {
          include: {
            user: { select: { medicalCouncilNumber: true, department: true } },
          },
        },
        appointment: {
          include: { hospital: true, service: true },
        },
      },
    });

    console.log("   ✅ Retrieved Prescription from Database!");
    console.log("   Prescription ID:", result.id);
    console.log("   Patient Name:", result.patient?.name);
    console.log("   Doctor Name: Dr.", result.doctor?.name);
    console.log("   Hospital Name:", result.appointment?.hospital?.name);
    console.log("   Medications Count:", result.medications?.length);
    console.log("   Medication #1:", result.medications?.[0]?.name, "-", result.medications?.[0]?.frequency);
    console.log("   Medication #2:", result.medications?.[1]?.name, "-", result.medications?.[1]?.frequency);
    console.log("   Medication #3:", result.medications?.[2]?.name, "-", result.medications?.[2]?.frequency);
    console.log("   Doctor Clinical Notes:", result.notes);

    console.log("\n=== ALL DIGITAL PRESCRIPTION TESTS PASSED! ===");
  } catch (error) {
    console.error("❌ Test error:", error);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
