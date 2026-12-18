import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { requirementData } from "@/lib/requirement-input";

export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const reqs = await prisma.requirementTemplate.findMany({
    include: { content: { select: { id: true, code: true, title: true, type: true } } },
    orderBy: [{ phase: "asc" }, { order: "asc" }],
  });
  return NextResponse.json(reqs);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const data = requirementData(await req.json());
  if (!data.name || !data.phase) {
    return NextResponse.json({ error: "Nombre y fase son requeridos" }, { status: 400 });
  }
  const last = await prisma.requirementTemplate.findFirst({ where: { phase: data.phase }, orderBy: { order: "desc" } });
  const created = await prisma.requirementTemplate.create({
    data: { ...data, name: data.name, phase: data.phase, order: (last?.order ?? 0) + 10 },
  });
  return NextResponse.json(created, { status: 201 });
}
