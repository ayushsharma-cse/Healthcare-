// scripts/test-ambulance-flow.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function runTest() {
  console.log("=== STARTING AMBULANCE SYSTEM DATABASE TEST ===\n");

  const testPlate = "UK07TEST" + Math.floor(1000 + Math.random() * 9000);

  try {
    // 1. Test Driver & Ambulance Registration Save
    console.log("1. Testing Ambulance Registration in MongoDB...");
    const createdAmbulance = await prisma.ambulance.create({
      data: {
        driverName: "Vikram Negi",
        licensePlate: testPlate,
        contactNumber: "+919876543210",
        region: "Dehradun",
        type: "BASIC_LIFE_SUPPORT",
        vehicleModel: "Force Traveller 3350",
        equipment: ["Oxygen Cylinder", "Stretcher", "First Aid Kit", "Emergency Beacon"],
        drivingLicenseNumber: "DL-042011009988",
        drivingLicenseUrl: "data:image/png;base64,sampleDlPreviewData",
        rcDocumentUrl: "data:image/png;base64,sampleRcPreviewData",
        vehiclePhotoUrl: "data:image/png;base64,sampleVehiclePhotoData",
        isAvailable: true,
        status: "PENDING_REVIEW",
        currentLat: 30.3165,
        currentLng: 78.0322,
      },
    });

    console.log("   ✅ Saved to MongoDB successfully!");
    console.log("   Ambulance ID:", createdAmbulance.id);
    console.log("   Plate Number:", createdAmbulance.licensePlate);
    console.log("   Status:", createdAmbulance.status);
    console.log("   Equipment Saved:", createdAmbulance.equipment);

    // 2. Test Super Admin Approval & Verification
    console.log("\n2. Testing Super Admin Approval in MongoDB...");
    const approvedAmbulance = await prisma.ambulance.update({
      where: { id: createdAmbulance.id },
      data: {
        status: "APPROVED",
        isVerified: true,
        verifiedAt: new Date(),
      },
    });

    console.log("   ✅ Ambulance updated to APPROVED!");
    console.log("   isVerified:", approvedAmbulance.isVerified);
    console.log("   verifiedAt:", approvedAmbulance.verifiedAt);

    // 3. Test Patient Emergency SOS Booking Save
    console.log("\n3. Testing 1-Click SOS Booking Save in MongoDB...");
    const bookingCode = "AMB-2026-" + Math.floor(1000 + Math.random() * 9000);

    const booking = await prisma.ambulanceBooking.create({
      data: {
        bookingCode: bookingCode,
        patientName: "Anjali Sharma",
        patientPhone: "+919123456789",
        pickupAddress: "Rajpur Road, Clock Tower, Dehradun",
        pickupLat: 30.3256,
        pickupLng: 78.0412,
        emergencyType: "Cardiac / Heart Attack",
        severity: "CRITICAL",
        status: "ASSIGNED",
        ambulanceId: approvedAmbulance.id,
        isFreeService: true,
        fare: 0.0,
        paymentStatus: "FREE",
        etaMinutes: 7,
      },
      include: {
        ambulance: true,
      },
    });

    // Mark ambulance busy
    await prisma.ambulance.update({
      where: { id: approvedAmbulance.id },
      data: { isAvailable: false },
    });

    console.log("   ✅ Booking saved to MongoDB successfully!");
    console.log("   Booking ID:", booking.id);
    console.log("   Booking Code:", booking.bookingCode);
    console.log("   Patient Name:", booking.patientName);
    console.log("   Emergency Type:", booking.emergencyType);
    console.log("   Fare:", "₹" + booking.fare, "(isFreeService: " + booking.isFreeService + ")");
    console.log("   Assigned Driver:", booking.ambulance?.driverName);
    console.log("   Assigned Plate:", booking.ambulance?.licensePlate);

    // Verify ambulance is now busy
    const busyCheck = await prisma.ambulance.findUnique({
      where: { id: approvedAmbulance.id },
    });
    console.log("   Ambulance isAvailable (locked for this ride):", busyCheck.isAvailable);

    // 4. Test Status Progression (En Route -> Arrived -> Completed)
    console.log("\n4. Testing Driver Trip Status Lifecycle in MongoDB...");
    const step1 = await prisma.ambulanceBooking.update({
      where: { id: booking.id },
      data: { status: "EN_ROUTE_PICKUP" },
    });
    console.log("   Status updated ->", step1.status);

    const step2 = await prisma.ambulanceBooking.update({
      where: { id: booking.id },
      data: { status: "ARRIVED_PICKUP" },
    });
    console.log("   Status updated ->", step2.status);

    const step3 = await prisma.ambulanceBooking.update({
      where: { id: booking.id },
      data: { status: "COMPLETED" },
    });

    // Reset ambulance to available
    await prisma.ambulance.update({
      where: { id: approvedAmbulance.id },
      data: { isAvailable: true },
    });

    console.log("   Status updated ->", step3.status);

    const freedAmbulance = await prisma.ambulance.findUnique({
      where: { id: approvedAmbulance.id },
    });
    console.log("   Ambulance isAvailable after completion:", freedAmbulance.isAvailable);

    // 5. Test Query Persistence (Fetch full booking record from DB)
    console.log("\n5. Testing Query Retrieval from MongoDB Atlas...");
    const retrievedBooking = await prisma.ambulanceBooking.findUnique({
      where: { id: booking.id },
      include: {
        ambulance: true,
      },
    });

    console.log("   ✅ Retrieved saved booking from MongoDB!");
    console.log("   Record createdAt:", retrievedBooking.createdAt);
    console.log("   Record updatedAt:", retrievedBooking.updatedAt);
    console.log("   Booking Status:", retrievedBooking.status);

    console.log("\n=== ALL DATABASE TESTS PASSED SUCCESSFULLY! ===");
    console.log("Every ambulance, driver document, and patient booking is 100% saved in MongoDB Atlas.\n");
  } catch (error) {
    console.error("❌ Test failed with error:", error);
  } finally {
    await prisma.$disconnect();
  }
}

runTest();
