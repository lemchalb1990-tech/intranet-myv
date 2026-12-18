import { prisma } from "@/lib/db";
import { STAGE_LABEL } from "@/lib/pipeline";
import { perfilEvaluador, resumen, type EstadoData } from "@/lib/estado-situacion";

export const unidadLabel = (u: { unitNumber: string | null; name: string; type?: string | null }) =>
  u.unitNumber ? `${u.type === "Casa" ? "Casa" : "Depto"} ${u.unitNumber}` : u.name;

/** Todo lo que necesitan la calculadora, las solicitudes, la aprobación y la entrega de una operación. */
export async function cargarOperacion(id: string) {
  const u = await prisma.unidad.findUnique({
    where: { id },
    select: {
      id: true, name: true, unitNumber: true, type: true, etapa: true, etapaDesde: true, deliveryType: true,
      precioListaUF: true, precioEstacionamientoUF: true, precioBodegaUF: true, simulacion: true, entrega: true,
      proyecto: { select: { name: true, address: true, inmobiliaria: { select: { name: true } } } },
      client: {
        select: {
          id: true, phone: true,
          user: { select: { name: true, rut: true, email: true } },
          executive: { select: { name: true, email: true } },
          estadoSituacion: { select: { data: true } },
        },
      },
      documents: { where: { kind: "REQUESTED" }, select: { id: true, title: true, status: true, fileUrl: true, fileName: true } },
      solicitudesCredito: {
        orderBy: { createdAt: "desc" },
        include: { entidad: { select: { id: true, nombre: true, tipo: true } }, ejecutivo: { select: { nombre: true } } },
      },
    },
  });
  if (!u) return null;
  const data = (u.client.estadoSituacion?.data ?? {}) as EstadoData;
  const r = resumen(data);
  const perfil = perfilEvaluador(data);
  const precioUF = (u.precioListaUF ?? 0) + (u.precioEstacionamientoUF ?? 0) + (u.precioBodegaUF ?? 0);
  const aprobados = u.documents.filter((d) => d.status === "APPROVED");
  return {
    unidad: {
      id: u.id, label: unidadLabel(u), name: u.name, etapa: u.etapa, etapaLabel: STAGE_LABEL[u.etapa], etapaDesde: u.etapaDesde,
      deliveryType: u.deliveryType, precioUF, proyecto: u.proyecto?.name ?? null, direccion: u.proyecto?.address ?? null,
      inmobiliaria: u.proyecto?.inmobiliaria?.name ?? null, simulacion: u.simulacion, entrega: u.entrega,
    },
    cliente: {
      id: u.client.id, name: u.client.user.name, rut: u.client.user.rut, email: u.client.user.email, phone: u.client.phone,
      asesor: u.client.executive?.name ?? null, asesorEmail: u.client.executive?.email ?? null,
    },
    perfil: {
      renta: r.ingresoTotal,
      deudas: perfil.titular.consumo + perfil.titular.hipotecarios + (perfil.codeudor ? perfil.codeudor.consumo + perfil.codeudor.hipotecarios : 0),
      edadTitular: perfil.titular.edad || null,
      codeudorIndependiente: !!perfil.codeudor && perfil.codeudor.tipo !== "Dependiente",
    },
    documentos: { total: u.documents.length, aprobados: aprobados.length, nombres: aprobados.map((d) => d.title), archivos: aprobados.filter((d) => d.fileUrl).map((d) => ({ title: d.title, fileUrl: d.fileUrl!, fileName: d.fileName })) },
    solicitudes: u.solicitudesCredito,
  };
}
