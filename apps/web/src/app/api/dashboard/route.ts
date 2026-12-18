import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { ROLE_LABELS, type AnyRole } from "@/lib/permissions";
import { STAGES, STAGE_LABEL } from "@/lib/pipeline";

/** UF del día desde mindicador.cl (caché de 1 hora). */
async function ufDelDia(): Promise<{ valor: number; fecha: string } | null> {
  try {
    const res = await fetch("https://mindicador.cl/api/uf", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { serie?: { fecha: string; valor: number }[] };
    const s = j.serie?.[0];
    return s && Number.isFinite(s.valor) ? { valor: s.valor, fecha: s.fecha } : null;
  } catch {
    return null;
  }
}

const ATRASO_DIAS = 7;

/**
 * Panel de inicio (pantalla "Panel del administrador" de la maqueta).
 * Indicadores y estados según los clientes que ve el usuario; la carga por usuario, las integraciones
 * y los pendientes de administración solo para quien administra usuarios o configuración.
 */
export async function GET() {
  const guard = await requireStaff("dashboard.view");
  if (!guard.ok) return guard.response;
  const { clientScope, can, session } = guard.ctx;
  const isAdmin = can("users.manage") || can("settings.manage");

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const limiteAtraso = new Date(Date.now() - ATRASO_DIAS * 24 * 3600 * 1000);
  const projectWhere = { client: clientScope };

  const [
    totalClients,
    clientesActivos,
    totalProjects,
    unidadesMes,
    pendingDocs,
    observedDocs,
    projectsByStatus,
  ] = await Promise.all([
    prisma.client.count({ where: clientScope }),
    prisma.client.count({ where: { ...clientScope, user: { lastLoginAt: { not: null } } } }),
    prisma.unidad.count({ where: projectWhere }),
    prisma.unidad.count({ where: { ...projectWhere, createdAt: { gte: inicioMes } } }),
    prisma.document.count({ where: { status: "UPLOADED", client: clientScope } }),
    prisma.document.count({ where: { status: "REJECTED", client: clientScope } }),
    prisma.projectStatus.findMany({
      include: { _count: { select: { projects: { where: projectWhere } } } },
      orderBy: { order: "asc" },
    }),
  ]);

  const base = {
    totalClients,
    clientesActivos,
    totalProjects,
    unidadesMes,
    pendingDocs,
    observedDocs,
    projectsByStatus: projectsByStatus.map((s) => ({ id: s.id, name: s.name, color: s.color, count: s._count.projects })),
  };
  if (!isAdmin) return NextResponse.json({ ...base, mine: await miInicio(session.userId, clientScope, hoy) });

  const [staff, correosHoy, correosFallidos, preReservas, sinEstado, contenidosSinCargar, settings, accesos, uf] = await Promise.all([
    prisma.user.findMany({
      where: { role: { notIn: ["CLIENT", "SUPER_ADMIN"] } },
      select: {
        id: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        _count: { select: { assignedClients: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.emailLog.count({ where: { sentAt: { gte: hoy } } }),
    prisma.emailLog.count({ where: { sentAt: { gte: hoy }, status: "FAILED" } }),
    prisma.reserva.count({ where: { status: "PRE_RESERVA" } }),
    prisma.client.count({ where: { estadoSituacion: null } }),
    prisma.contentItem.count({ where: { isActive: true, url: null, fileUrl: null } }),
    prisma.settings.findFirst(),
    prisma.accessLog.findMany({
      orderBy: { at: "desc" },
      take: 5,
      select: { id: true, action: true, detail: true, at: true, email: true, user: { select: { name: true } } },
    }),
    ufDelDia(),
  ]);

  // Atrasos por asesor: documentos pendientes u observados de sus clientes con más de 7 días.
  const atrasos = await prisma.document.groupBy({
    by: ["clientId"],
    where: { status: { in: ["PENDING", "REJECTED"] }, kind: "REQUESTED", createdAt: { lt: limiteAtraso } },
    _count: { _all: true },
  });
  const clientesConAtraso = atrasos.length
    ? await prisma.client.findMany({ where: { id: { in: atrasos.map((a) => a.clientId) } }, select: { id: true, executiveId: true } })
    : [];
  const atrasoPorAsesor = new Map<string, number>();
  for (const a of atrasos) {
    const exec = clientesConAtraso.find((c) => c.id === a.clientId)?.executiveId;
    if (exec) atrasoPorAsesor.set(exec, (atrasoPorAsesor.get(exec) ?? 0) + a._count._all);
  }

  const correoOk =
    (settings?.emailProvider === "resend" && !!settings.resendApiKey) ||
    !!(settings?.smtpHost && settings.smtpUser && settings.smtpPassword);
  const microsoftOk = !!(process.env.MS_TENANT_ID && process.env.MS_CLIENT_ID && process.env.MS_CLIENT_SECRET);

  const pendientes: string[] = [];
  if (pendingDocs > 0) pendientes.push(`${pendingDocs} ${pendingDocs === 1 ? "documento recibido espera" : "documentos recibidos esperan"} revisión`);
  if (preReservas > 0) pendientes.push(`${preReservas} ${preReservas === 1 ? "pre-reserva sin registrar" : "pre-reservas sin registrar"} en la inmobiliaria`);
  if (sinEstado > 0) pendientes.push(`${sinEstado} ${sinEstado === 1 ? "cliente no ha completado" : "clientes no han completado"} su Estado de Situación`);
  if (correosFallidos > 0) pendientes.push(`${correosFallidos} ${correosFallidos === 1 ? "correo falló" : "correos fallaron"} hoy: revisar datos de contacto`);
  if (!correoOk) pendientes.push("Configurar el proveedor de correo para que salgan los avisos");
  if (!settings?.reservaBankInfo) pendientes.push("Cargar los datos bancarios de la reserva en Configuración");
  if (!settings?.preReservaNotifyEmails) pendientes.push("Cargar los correos que reciben el aviso de pre-reserva");
  if (contenidosSinCargar > 0) pendientes.push(`${contenidosSinCargar} videos y guías de la Biblioteca sin cargar`);
  const sinIngreso = staff.filter((u) => u.isActive && !u.lastLoginAt).length;
  if (sinIngreso > 0) pendientes.push(`${sinIngreso} ${sinIngreso === 1 ? "usuario del equipo no ha ingresado" : "usuarios del equipo no han ingresado"} por primera vez`);

  const activos = staff.filter((u) => u.isActive);
  const maxCarga = Math.max(1, ...activos.map((u) => u._count.assignedClients));

  // SLA vencidos: operaciones que llevan más días en su etapa que el plazo de esa etapa.
  const enCurso = await prisma.unidad.findMany({ where: { ...projectWhere, etapa: { not: "CERRADA" } }, select: { etapa: true, etapaDesde: true } });
  const porEtapa = new Map<string, number>();
  for (const u of enCurso) {
    const sla = STAGES.find((s) => s.key === u.etapa)?.slaDays ?? 0;
    if (sla > 0 && u.etapaDesde && (Date.now() - +u.etapaDesde) / 86400000 > sla) porEtapa.set(u.etapa, (porEtapa.get(u.etapa) ?? 0) + 1);
  }
  const topEtapa = [...porEtapa.entries()].sort((a, b) => b[1] - a[1])[0];

  return NextResponse.json({
    ...base,
    admin: {
      slaVencidos: [...porEtapa.values()].reduce((a, b) => a + b, 0),
      slaDetalle: topEtapa ? `${topEtapa[1]} en ${STAGE_LABEL[topEtapa[0]]}` : "Todo dentro de plazo",
      usuariosActivos: activos.length,
      usuariosSinIngreso: sinIngreso,
      correosHoy,
      correosFallidos,
      carga: activos.map((u) => ({
        id: u.id,
        name: u.name,
        role: ROLE_LABELS[u.role as AnyRole] ?? u.role,
        clientes: u._count.assignedClients,
        atrasos: atrasoPorAsesor.get(u.id) ?? 0,
        pct: u._count.assignedClients / maxCarga,
      })),
      integraciones: [
        { name: "Microsoft 365", ok: microsoftOk, detail: microsoftOk ? "Ingreso del equipo activo" : "Pendiente de configurar" },
        { name: "Correo", ok: correoOk, detail: correoOk ? (settings?.emailProvider === "resend" ? "Resend" : "SMTP") : "Sin proveedor" },
        { name: "UF diaria", ok: !!uf, detail: uf
          ? `$ ${uf.valor.toLocaleString("es-CL", { minimumFractionDigits: 2 })} · ${new Date(uf.fecha).toLocaleDateString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric" })}`
          : "Sin conexión con mindicador.cl" },
      ],
      pendientes,
      accesos: accesos.map((a) => ({
        id: a.id,
        quien: a.user?.name ?? a.email ?? "—",
        action: a.action,
        detail: a.detail,
        at: a.at,
      })),
    },
  });
}


/** Inicio del asesor / gestor (maqueta 11): sus tareas, atrasos, correos de hoy y actividad de sus clientes. */
async function miInicio(userId: string, clientScope: object, hoy: Date) {
  const ahora = new Date();
  const [me, tareas, abiertas, atrasadas, correosHoy, correosAuto, cambios, subidos, correos] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, role: true } }),
    prisma.task.findMany({
      where: { assignedToId: userId, status: { not: "HECHA" } },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      take: 6,
      select: {
        id: true, title: true, dueAt: true, status: true,
        client: { select: { id: true, user: { select: { name: true } } } },
        unidad: { select: { name: true, unitNumber: true, type: true } },
      },
    }),
    prisma.task.count({ where: { assignedToId: userId, status: { not: "HECHA" } } }),
    prisma.task.count({ where: { assignedToId: userId, status: { not: "HECHA" }, dueAt: { lt: ahora } } }),
    prisma.emailLog.count({ where: { sentAt: { gte: hoy }, client: clientScope } }),
    prisma.emailLog.count({ where: { sentAt: { gte: hoy }, client: clientScope, sentById: null } }),
    prisma.estadoSituacionChange.findMany({
      where: { estado: { client: clientScope } },
      orderBy: { changedAt: "desc" },
      take: 4,
      select: { id: true, label: true, changedByName: true, changedAt: true, estado: { select: { client: { select: { user: { select: { name: true } } } } } } },
    }),
    prisma.document.findMany({
      where: { client: clientScope, uploadedAt: { not: null } },
      orderBy: { uploadedAt: "desc" },
      take: 4,
      select: { id: true, title: true, uploadedAt: true, client: { select: { user: { select: { name: true } } } } },
    }),
    prisma.emailLog.findMany({
      where: { client: clientScope },
      orderBy: { sentAt: "desc" },
      take: 4,
      select: { id: true, subject: true, sentAt: true, sentByName: true, client: { select: { user: { select: { name: true } } } } },
    }),
  ]);
  const actividad = [
    ...cambios.map((c) => ({ id: `e${c.id}`, tipo: "estado", texto: `${c.estado.client?.user.name ?? c.changedByName} actualizó su Estado de Situación (${c.label})`, por: c.changedByName, at: c.changedAt })),
    ...subidos.map((d) => ({ id: `d${d.id}`, tipo: "documento", texto: `${d.client.user.name} subió "${d.title}"`, por: null, at: d.uploadedAt! })),
    ...correos.map((m) => ({ id: `m${m.id}`, tipo: "correo", texto: `Correo "${m.subject}" a ${m.client?.user.name ?? ""}`, por: m.sentByName ?? "automático", at: m.sentAt })),
  ].sort((a, b) => +b.at - +a.at).slice(0, 6);

  const h = Number(new Intl.DateTimeFormat("es-CL", { hour: "numeric", hourCycle: "h23", timeZone: "America/Santiago" }).format(ahora));
  const saludo = h < 12 ? "Buenos días" : h < 20 ? "Buenas tardes" : "Buenas noches";
  return {
    nombre: me?.name.split(/\s+/)[0] ?? "",
    rol: me?.role === "CREDIT_MANAGER" ? "gestor" : "asesor",
    saludo,
    tareas,
    abiertas,
    atrasadas,
    correosHoy,
    correosAuto,
    actividad,
  };
}
