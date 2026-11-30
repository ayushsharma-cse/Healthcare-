const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");
const prisma = new PrismaClient();

async function registerAyush() {
  console.log("=== REGISTERING USER & AMBULANCE FOR AYUSH ===\n");

  // 1. Create or update User Ayush
  const email = "ayush@healthcare.com";
  const hashedPassword = await bcrypt.hash("Password@123", 10);

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        name: "Ayush",
        email: email,
        phone: "+919876543210",
        password: hashedPassword,
        role: "PATIENT",
        isEmailVerified: true,
      },
    });
    console.log("✅ User registered successfully:");
  } else {
    console.log("ℹ️ User already existed, updated details:");
  }
  console.log("   ID:", user.id);
  console.log("   Name:", user.name);
  console.log("   Email:", user.email);
  console.log("   Phone:", user.phone);
  console.log("   Role:", user.role);

  // 2. Create Ambulance registered to Ayush
  const licensePlate = "UK07AY1080";
  let ambulance = await prisma.ambulance.findUnique({
    where: { licensePlate },
  });

  if (!ambulance) {
    ambulance = await prisma.ambulance.create({
      data: {
        driverName: "Ayush",
        licensePlate: licensePlate,
        contactNumber: "+919876543210",
        region: "Dehradun",
        type: "ADVANCED_LIFE_SUPPORT",
        vehicleModel: "Force Traveller 3350 Emergency Care",
        equipment: [
          "Medical Oxygen Cylinder",
          "Foldable Patient Stretcher",
          "Defibrillator / AED",
          "First Aid Kit & Trauma Bag",
          "Emergency Siren & Flashing Beacon",
          "Ventilator / Suction Machine",
          "Air Conditioning & Climate Control",
        ],
        drivingLicenseNumber: "DL-072024AYUSH1",
        hospitalId: "6b0b1858596b15aca7509a39", // Doon Medical College & Hospital
        status: "APPROVED",
        isVerified: true,
        verifiedAt: new Date(),
        isAvailable: true,
        currentLat: 30.3165,
        currentLng: 78.0322,
      },
      include: {
        hospital: { select: { name: true, city: true } },
      },
    });
    console.log("\n✅ Ambulance registered successfully for Ayush:");
  } else {
    ambulance = await prisma.ambulance.update({
      where: { licensePlate },
      data: {
        driverName: "Ayush",
        status: "APPROVED",
        isVerified: true,
        isAvailable: true,
        currentLat: 30.3165,
        currentLng: 78.0322,
      },
      include: {
        hospital: { select: { name: true, city: true } },
      },
    });
    console.log("\nℹ️ Ambulance already exists, updated to APPROVED & Available:");
  }

  console.log("   ID:", ambulance.id);
  console.log("   Driver Name:", ambulance.driverName);
  console.log("   License Plate:", ambulance.licensePlate);
  console.log("   Contact Phone:", ambulance.contactNumber);
  console.log("   Region:", ambulance.region);
  console.log("   Hospital:", ambulance.hospital?.name);
  console.log("   Type:", ambulance.type);
  console.log("   Status:", ambulance.status);
  console.log("   isAvailable:", ambulance.isAvailable);
  console.log("   Equipment Count:", ambulance.equipment.length);

  // 3. Verify public fleet visibility
  console.log("\n3. Verifying public fleet visibility via API service logic...");
  const fleetMatches = await prisma.ambulance.findMany({
    where: {
      status: "APPROVED",
      isAvailable: true,
    },
    include: { hospital: true },
  });

  const ayushInFleet = fleetMatches.find((a) => a.licensePlate === licensePlate);
  if (ayushInFleet) {
    console.log("   ✅ CONFIRMED: Ayush's ambulance is active & visible in the Fleet Directory!");
  } else {
    console.error("   ❌ NOT found in available fleet!");
  }
}

registerAyush()
  .catch((e) => console.error("Error:", e))
  .finally(() => prisma.$disconnect());
