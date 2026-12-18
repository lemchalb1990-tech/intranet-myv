import fs from "fs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessUnidad, requireStaff } from "@/lib/authz";
import { cargarOperacion } from "@/lib/operacion";
import { baseTemplate, sendEmail } from "@/lib/email";
import { getFilePath } from "@/lib/storage";
import { logAccess } from "@/lib/access-log";
import { parrafosSolicitud } from "@/lib/solicitud-texto";
import { formatRut } from "@/lib/rut";
import { ROLE_LABELS, type AnyRole } from "@/lib/permissions";

type Ctx = { params: Promise<{ id: string }> };
const MAX_ADJUNTOS = 18 * 1024 * 1024;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Envía la operación a las entidades elegidas: un correo por entidad a su ejecutivo, con copia al asesor
 * y los documentos aprobados adjuntos (hasta 18 MB en total). Cada envío queda en el historial.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("pipeline.move");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessUnidad(guard.ctx, id))) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const op = await cargarOperacion(id);
  if (!op) return NextResponse.json({ error: "Operación no encontrada" }, { status: 404 });
  const sim = op.unidad.simulacion as { valorUF?: number; pieUF?: number; plazo?: number; renta?: number } | null;
  if (!sim?.valorUF) return NextResponse.json({ error: "Primero guarda la simulación en la calculadora" }, { status: 400 });

  const b = await req.json().catch(() => ({}));
  const envios = (Array.isArray(b.envios) ? b.envios : []).slice(0, 10) as { entidadId?: string; ejecutivoId?: string }[];
  if (envios.length === 0) return NextResponse.json({ error: "Elige al menos una entidad" }, { status: 400 });

  const entidades = await prisma.entidadFinanciera.findMany({
    where: { id: { in: envios.map((e) => String(e.entidadId)) }, activa: true },
    include: { ejecutivos: { where: { activo: true } } },
  });
  const [me, settings] = await Promise.all([
    prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true, role: true } }),
    prisma.settings.findFirst({ select: { platformName: true } }),
  ]);
  const plataforma = settings?.platformName ?? "M&V Gestión Inteligente";
  const firma = `${me?.name ?? ""} · ${ROLE_LABELS[me?.role as AnyRole] ?? "Equipo"} MYV`;

  // Adjuntos: documentos aprobados de la operación, mientras quepan.
  const adjuntos: { filename: string; content: Buffer }[] = [];
  let total = 0;
  for (const a of op.documentos.archivos) {
    try {
      const buf = fs.readFileSync(getFilePath(a.fileUrl));
      if (total + buf.length > MAX_ADJUNTOS) continue;
      total += buf.length;
      const ext = (a.fileName ?? a.fileUrl).split(".").pop();
      adjuntos.push({ filename: `${a.title.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 60)}.${ext}`, content: buf });
    } catch {
      /* archivo no disponible: se omite */
    }
  }

  const montoUF = Math.max(0, (sim.valorUF ?? 0) - (sim.pieUF ?? 0));
  const resultados: { entidad: string; ok: boolean; error?: string }[] = [];
  for (const env of envios) {
    const ent = entidades.find((e) => e.id === env.entidadId);
    if (!ent) continue;
    const ej = ent.ejecutivos.find((x) => x.id === env.ejecutivoId) ?? ent.ejecutivos[0];
    if (!ej) { resultados.push({ entidad: ent.nombre, ok: false, error: "sin ejecutivo registrado" }); continue; }
    const parrafos = parrafosSolicitud({
      ejecutivo: ej.nombre, cliente: op.cliente.name, rut: op.cliente.rut ? formatRut(op.cliente.rut) : null, unidad: op.unidad.label,
      proyecto: op.unidad.proyecto, valorUF: sim.valorUF ?? 0, montoUF, plazo: sim.plazo ?? 25,
      piePct: sim.valorUF ? Math.round(((sim.pieUF ?? 0) / sim.valorUF) * 100) : null, renta: sim.renta ?? 0,
      codeudor: op.perfil.codeudorIndependiente || false, firma,
    });
    const html = baseTemplate(plataforma, parrafos.map((p) => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</p>`).join("") +
      (adjuntos.length ? `<p style="font-size:13px;color:#5b6478">Adjuntos (${adjuntos.length}): ${esc(adjuntos.map((a) => a.filename).join(" · "))}</p>` : ""));
    let ok = true;
    let error: string | undefined;
    let estadoCorreo = "SENT";
    try {
      estadoCorreo = await sendEmail(ej.email, `Solicitud de crédito hipotecario · ${op.cliente.name} · ${op.unidad.label}`, html, {
        clientId: op.cliente.id, kind: "CREDIT_REQUEST", sentById: guard.ctx.session.userId, sentByName: me?.name,
        cc: op.cliente.asesorEmail, attachments: adjuntos,
      });
    } catch (e) {
      ok = false;
      error = (e as Error).message;
    }
    if (ok) {
      await prisma.solicitudCredito.create({
        data: {
          unidadId: id, entidadId: ent.id, ejecutivoId: ej.id, para: ej.email, montoUF, plazoAnios: sim.plazo ?? 25,
          adjuntos: adjuntos.length, enviadoPorId: guard.ctx.session.userId, enviadoPorNombre: me?.name ?? null,
          respuesta: estadoCorreo === "NOT_CONFIGURED" ? "El correo quedó registrado pero no salió: falta configurar el proveedor de correo." : null,
        },
      });
    }
    resultados.push({ entidad: ent.nombre, ok, error: error ?? (estadoCorreo === "NOT_CONFIGURED" ? "sin proveedor de correo" : undefined) });
  }
  await logAccess("CREDIT_REQUEST_SENT", { userId: guard.ctx.session.userId, email: op.cliente.email, detail: `${op.unidad.label}: ${resultados.filter((r) => r.ok).map((r) => r.entidad).join(", ")}` });
  return NextResponse.json({ resultados, adjuntos: adjuntos.length });
}
