const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const approvedTotal = await prisma.ambulance.findMany({ where: { status: "APPROVED" } });
  console.log("Approved total count:", approvedTotal.length);

  const approvedAndAvailable = await prisma.ambulance.findMany({
    where: { status: "APPROVED", isAvailable: true }
  });
  console.log("Approved & Available count:", approvedAndAvailable.length);

  const pending = await prisma.ambulance.findMany({
    where: { status: "PENDING_REVIEW" }
  });
  console.log("Pending Review count:", pending.length);
}

main().finally(() => prisma.$disconnect());
