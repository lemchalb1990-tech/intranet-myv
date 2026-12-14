import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";

export async function GET(req: NextRequest) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const action = searchParams.get("action");
  const logs = await prisma.accessLog.findMany({
    where: {
      ...(action ? { action } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: "insensitive" } },
              { user: { name: { contains: q, mode: "insensitive" } } },
              { detail: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { user: { select: { name: true, email: true, role: true } } },
    orderBy: { at: "desc" },
    take: 500,
  });
  return NextResponse.json(logs);
}
