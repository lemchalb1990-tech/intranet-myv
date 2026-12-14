import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { requirementData } from "@/lib/requirement-input";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const data = requirementData(await req.json());
  if (data.name === "") return NextResponse.json({ error: "El nombre es requerido" }, { status: 400 });
  const updated = await prisma.requirementTemplate.update({ where: { id }, data });
  return NextResponse.json(updated);
}

/** Elimina el requisito; los documentos ya solicitados se conservan. */
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("settings.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  await prisma.requirementTemplate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
