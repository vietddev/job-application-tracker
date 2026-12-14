import { NextResponse } from "next/server";
import { isDemoEmail } from "@/lib/demo";
import { maya, seedDemoApplications, seedMayaMatch } from "@/lib/demo-data";
import { requireApiUser } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Puts the shared demo account back to its starting applications and CV.
 * Only the demo account can call it, and it only touches that account's rows.
 */
export async function POST() {
  const auth = await requireApiUser();
  if (!auth.user) return auth.response;
  if (!isDemoEmail(auth.user.email)) {
    return NextResponse.json({ error: "Only the demo account can be reset." }, { status: 403 });
  }
  const userId = auth.user.id;
  await prisma.$transaction(
    async (tx) => {
      // The lock is released on commit or rollback, including on pooled connections.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('harbor-demo-reset'))`;
      await seedDemoApplications(tx, userId, maya);
      await seedMayaMatch(tx, userId);
    },
    { timeout: 20_000 },
  );
  return NextResponse.json({ ok: true });
}
