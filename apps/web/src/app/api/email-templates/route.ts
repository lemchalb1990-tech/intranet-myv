import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET() {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;

  const templates = await prisma.emailTemplate.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(templates);
}

export async function POST(req: NextRequest) {
  const guard = await requireStaff("templates.manage");
  if (!guard.ok) return guard.response;

  const { name, subject, body } = await req.json();

  if (!name || !subject) {
    return NextResponse.json({ error: "Nombre y asunto son requeridos" }, { status: 400 });
  }

  const template = await prisma.emailTemplate.create({
    data: { name, subject, body: body ?? "" },
  });

  return NextResponse.json(template, { status: 201 });
}
