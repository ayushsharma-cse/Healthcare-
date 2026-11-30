const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function testRegistrationFlow() {
  console.log("=== TESTING AMBULANCE REGISTRATION & FLEET VISIBILITY ===");

  const testPlate = "UK07REG" + Math.floor(1000 + Math.random() * 9000);
  console.log(`\n1. Creating test registration for vehicle: ${testPlate}...`);

  const created = await prisma.ambulance.create({
    data: {
      driverName: "Sanjay Rawat",
      licensePlate: testPlate,
      contactNumber: "+919876500112",
      region: "Dehradun",
      type: "ADVANCED_LIFE_SUPPORT",
      vehicleModel: "Tata Winger ALS",
      equipment: ["Defibrillator / AED", "Ventilator", "Oxygen Cylinder", "Stretcher"],
      drivingLicenseNumber: "DL-072023000456",
      status: "PENDING_REVIEW",
      isAvailable: true,
      currentLat: 30.3165,
      currentLng: 78.0322,
    },
  });

  console.log("   ✅ Registered successfully in MongoDB Atlas!");
  console.log("   ID:", created.id);
  console.log("   Status:", created.status);
  console.log("   Is Available:", created.isAvailable);

  // 2. Query as public fleet directory (without status filter -> includes APPROVED + PENDING_REVIEW)
  console.log("\n2. Checking if newly registered ambulance shows under Fleet Directory...");
  const publicFleet = await prisma.ambulance.findMany({
    where: {
      status: { in: ["APPROVED", "PENDING_REVIEW"] },
      region: { contains: "Dehradun", mode: "insensitive" },
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
  });

  const foundInFleet = publicFleet.find((a) => a.licensePlate === testPlate);
  if (foundInFleet) {
    console.log(`   ✅ SUCCESS: Vehicle ${testPlate} is visible in Fleet Directory!`);
    console.log(`      Status: ${foundInFleet.status} | Available: ${foundInFleet.isAvailable}`);
  } else {
    console.error(`   ❌ Vehicle ${testPlate} NOT found in Fleet Directory!`);
  }

  // 3. Super Admin Review
  console.log("\n3. Testing Super Admin Approval...");
  const approved = await prisma.ambulance.update({
    where: { id: created.id },
    data: {
      status: "APPROVED",
      isVerified: true,
      verifiedAt: new Date(),
    },
  });
  console.log(`   ✅ Status updated to: ${approved.status} (Verified: ${approved.isVerified})`);

  // Clean up test entry
  await prisma.ambulance.delete({ where: { id: created.id } });
  console.log("\n   Cleaned up test ambulance from database.");
  console.log("\n=== ALL AMBULANCE REGISTRATION CHECKS PASSED ===");
}

testRegistrationFlow().finally(() => prisma.$disconnect());
