import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const template = await prisma.emailTemplate.findUnique({ where: { id } });

  if (!template) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  return NextResponse.json(template);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("templates.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  const { name, subject, body } = await req.json();

  const template = await prisma.emailTemplate.update({
    where: { id },
    data: {
      name: name ?? undefined,
      subject: subject ?? undefined,
      body: body ?? undefined,
    },
  });

  return NextResponse.json(template);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireStaff("templates.manage");
  if (!guard.ok) return guard.response;

  const { id } = await params;
  await prisma.emailTemplate.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
