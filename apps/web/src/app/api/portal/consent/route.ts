import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logAccess } from "@/lib/access-log";
import { CONSENT_VERSION } from "@/lib/estado-situacion";

/** El cliente acepta el uso de sus datos personales (Ley 19.628). */
export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  await prisma.user.update({
    where: { id: session.userId },
    data: { consentAt: new Date(), consentVersion: CONSENT_VERSION },
  });
  await logAccess("CONSENT", { userId: session.userId, detail: `versión ${CONSENT_VERSION}` });
  return NextResponse.json({ ok: true });
}
