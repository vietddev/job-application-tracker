import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEMO_PASSWORD, maya, sam, seedDemoApplications, seedMayaMatch, type SeedApp } from "../src/lib/demo-data";

const prisma = new PrismaClient();

async function seedUser(email: string, name: string, passwordHash: string, apps: SeedApp[]) {
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash },
  });
  await prisma.resume.deleteMany({ where: { userId: user.id } });
  await seedDemoApplications(prisma, user.id, apps);
  return user;
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const mayaUser = await seedUser("demo@harbor.dev", "Maya Chen", passwordHash, maya);
  await seedMayaMatch(prisma, mayaUser.id);
  await seedUser("sam@harbor.dev", "Sam Okonkwo", passwordHash, sam);
  console.log("Seeded demo@harbor.dev and sam@harbor.dev");
  console.log(`Password for both accounts: ${DEMO_PASSWORD}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
