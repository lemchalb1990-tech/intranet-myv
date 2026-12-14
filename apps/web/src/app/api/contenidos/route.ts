import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { contentData } from "@/lib/content-input";

export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const items = await prisma.contentItem.findMany({
    include: {
      versions: { orderBy: { version: "desc" }, take: 10 },
      requirements: { select: { id: true, name: true, phase: true } },
    },
    orderBy: [{ code: "asc" }, { title: "asc" }],
  });
  return NextResponse.json(items);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("content.manage");
  if (!guard.ok) return guard.response;
  const data = contentData(await req.json());
  if (!data.title || !data.type) return NextResponse.json({ error: "Título y tipo son requeridos" }, { status: 400 });
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });
  try {
    const created = await prisma.contentItem.create({
      data: { ...data, title: data.title, type: data.type, updatedByName: me?.name },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "Ya existe un contenido con ese código" }, { status: 409 });
    }
    throw e;
  }
}
