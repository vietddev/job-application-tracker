import "dotenv/config";
import { existsSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";

// On Vercel the bundler rewrites the generated client's own location, so Prisma
// can't find the query engine next to it. Point at the traced copy explicitly.
if (process.env.VERCEL && !process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
  const engine = path.join(
    process.cwd(),
    "src/generated/prisma/libquery_engine-rhel-openssl-3.0.x.so.node",
  );
  if (existsSync(engine)) process.env.PRISMA_QUERY_ENGINE_LIBRARY = engine;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
