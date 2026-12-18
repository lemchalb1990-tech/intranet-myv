import { NextRequest, NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { STAGES, STAGE_LABEL } from "@/lib/pipeline";
import { ROLE_LABELS, STAFF_ROLES, type AnyRole } from "@/lib/permissions";

const DIA = 86400000;

/**
 * Reportes e indicadores (maqueta 24) de un mes (?mes=AAAA-MM, por defecto el actual).
 * Lo ven administradores y quienes ven el trabajo de todo el equipo.
 */
export async function GET(req: NextRequest) {
  const guard = await requireStaff();
  if (!guard.ok) return guard.response;
  const { can, clientScope } = guard.ctx;
  if (!can("users.manage") && !can("settings.manage") && !can("tasks.view_all")) {
    return NextResponse.json({ error: "No tienes permiso para ver los reportes" }, { status: 403 });
  }
  const m = req.nextUrl.searchParams.get("mes");
  const now = new Date();
  const [y, mo] = m && /^\d{4}-\d{2}$/.test(m) ? m.split("-").map(Number) : [now.getFullYear(), now.getMonth() + 1];
  const desde = new Date(y, mo - 1, 1);
  const hasta = new Date(y, mo, 1);
  const desdePrev = new Date(y, mo - 2, 1);
  const unidadScope = { client: clientScope };

  const [nuevas, nuevasPrev, unidades, movimientos, correos, correosAuto, staff, tareasHechas, docsRevisados, correosPorUsuario, atrasos, docs] = await Promise.all([
    prisma.unidad.count({ where: { ...unidadScope, createdAt: { gte: desde, lt: hasta } } }),
    prisma.unidad.count({ where: { ...unidadScope, createdAt: { gte: desdePrev, lt: desde } } }),
    prisma.unidad.findMany({ where: unidadScope, select: { etapa: true, etapaDesde: true, createdAt: true } }),
    prisma.accessLog.findMany({ where: { action: "PIPELINE_MOVE", at: { gte: desde, lt: hasta } }, select: { detail: true } }),
    prisma.emailLog.count({ where: { sentAt: { gte: desde, lt: hasta } } }),
    prisma.emailLog.count({ where: { sentAt: { gte: desde, lt: hasta }, sentById: null } }),
    prisma.user.findMany({ where: { role: { in: [...STAFF_ROLES] }, isActive: true }, select: { id: true, name: true, role: true } }),
    prisma.task.groupBy({ by: ["assignedToId"], where: { status: "HECHA", completedAt: { gte: desde, lt: hasta } }, _count: true }),
    prisma.document.groupBy({ by: ["reviewedById"], where: { reviewedAt: { gte: desde, lt: hasta } }, _count: true }),
    prisma.emailLog.groupBy({ by: ["sentById"], where: { sentAt: { gte: desde, lt: hasta }, sentById: { not: null } }, _count: true }),
    prisma.task.groupBy({ by: ["assignedToId"], where: { status: { not: "HECHA" }, dueAt: { lt: now } }, _count: true }),
    prisma.document.groupBy({ by: ["status"], where: { client: clientScope, createdAt: { gte: desde, lt: hasta }, kind: "REQUESTED" }, _count: true }),
  ]);

  // Días promedio en la etapa actual (operaciones en curso) y cuello de botella.
  const abiertas = unidades.filter((u) => u.etapa !== "CERRADA");
  const porEtapa = STAGES.filter((s) => s.key !== "CERRADA").map((s) => {
    const en = abiertas.filter((u) => u.etapa === s.key);
    const prom = en.length ? en.reduce((a, u) => a + (now.getTime() - +(u.etapaDesde ?? u.createdAt)) / DIA, 0) / en.length : 0;
    const vencidas = s.slaDays > 0 ? en.filter((u) => (now.getTime() - +(u.etapaDesde ?? u.createdAt)) / DIA > s.slaDays).length : 0;
    return { key: s.key, label: s.label, color: s.color, dias: Math.round(prom * 10) / 10, operaciones: en.length, sla: s.slaDays, vencidas };
  });
  const cuello = [...porEtapa].sort((a, b) => b.dias - a.dias)[0];

  // Embudo: cuántas operaciones llegaron al menos a cada etapa.
  const idx = (k: string) => STAGES.findIndex((s) => s.key === k);
  const embudo = STAGES.map((s, i) => ({ label: s.label, total: unidades.filter((u) => idx(u.etapa) >= i).length }));

  // Escrituras del mes: movimientos hacia Escritura registrados en el pipeline.
  const escrituras = movimientos.filter((l) => l.detail?.endsWith(`→ ${STAGE_LABEL.ESCRITURA}`)).length;
  const cerradas = unidades.filter((u) => ["ENTREGA", "CERRADA"].includes(u.etapa) && u.etapaDesde);
  const tiempoTotal = cerradas.length
    ? Math.round(cerradas.reduce((a, u) => a + (+u.etapaDesde! - +u.createdAt) / DIA, 0) / cerradas.length)
    : abiertas.length ? Math.round(abiertas.reduce((a, u) => a + (now.getTime() - +u.createdAt) / DIA, 0) / abiertas.length) : 0;

  const cnt = <T extends { _count: number }>(rows: T[], key: keyof T, id: string) => rows.find((r) => r[key] === id)?._count ?? 0;
  const productividad = staff
    .map((u) => {
      const tareas = cnt(tareasHechas, "assignedToId", u.id);
      const revisados = cnt(docsRevisados, "reviewedById", u.id);
      const enviados = cnt(correosPorUsuario, "sentById", u.id);
      return { id: u.id, name: u.name, rol: ROLE_LABELS[u.role as AnyRole] ?? u.role, tareas, revisados, enviados, gestiones: tareas + revisados + enviados, atrasos: cnt(atrasos, "assignedToId", u.id) };
    })
    .sort((a, b) => b.gestiones - a.gestiones);

  const docCount = (s: string) => docs.find((d) => d.status === s)?._count ?? 0;

  return NextResponse.json({
    periodo: { mes: `${y}-${String(mo).padStart(2, "0")}`, label: desde.toLocaleDateString("es-CL", { month: "long", year: "numeric" }) },
    kpis: {
      nuevas,
      nuevasVar: nuevasPrev ? Math.round(((nuevas - nuevasPrev) / nuevasPrev) * 100) : null,
      escrituras,
      tiempoTotal,
      tiempoTotalBase: cerradas.length ? "hasta la entrega" : "de las operaciones en curso",
      slaVencidos: porEtapa.reduce((a, e) => a + e.vencidas, 0),
      correos,
      correosAuto,
      horasAhorradas: Math.round((correosAuto * 5) / 60),
    },
    porEtapa,
    cuello: cuello && cuello.dias > 0 ? cuello.label : null,
    embudo,
    documentos: { solicitados: docs.reduce((a, d) => a + d._count, 0), aprobados: docCount("APPROVED"), observados: docCount("REJECTED"), enRevision: docCount("UPLOADED"), pendientes: docCount("PENDING") },
    productividad,
  });
}
