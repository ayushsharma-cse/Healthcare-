const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");
const prisma = new PrismaClient();

async function createSuperAdmin() {
  const email = "admin@healthcare.gov.in";
  const hashedPassword = await bcrypt.hash("Admin@123", 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      role: "SUPER_ADMIN",
      password: hashedPassword,
      isEmailVerified: true,
      name: "State Super Admin",
    },
    create: {
      name: "State Super Admin",
      email: email,
      password: hashedPassword,
      phone: "+911123456789",
      role: "SUPER_ADMIN",
      isEmailVerified: true,
    },
  });

  console.log("✅ Super Admin Account created/updated successfully:");
  console.log("   ID:", admin.id);
  console.log("   Name:", admin.name);
  console.log("   Email:", admin.email);
  console.log("   Role:", admin.role);
}

createSuperAdmin().finally(() => prisma.$disconnect());
