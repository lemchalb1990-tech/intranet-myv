import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET() {
  const guard = await requireStaff("dashboard.view");
  if (!guard.ok) return guard.response;
  const { clientScope } = guard.ctx;

  const clientWhere = clientScope;
  const projectWhere = { client: clientScope };
  const documentWhere = { status: "UPLOADED" as const, client: clientScope };

  const [totalClients, totalProjects, pendingDocs, projectsByStatus] =
    await Promise.all([
      prisma.client.count({ where: clientWhere }),
      prisma.unidad.count({ where: projectWhere }),
      prisma.document.count({ where: documentWhere }),
      prisma.projectStatus.findMany({
        include: {
          _count: { select: { projects: true } },
        },
        orderBy: { order: "asc" },
      }),
    ]);

  return NextResponse.json({
    totalClients,
    totalProjects,
    pendingDocs,
    projectsByStatus: projectsByStatus.map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      count: s._count.projects,
    })),
  });
}
