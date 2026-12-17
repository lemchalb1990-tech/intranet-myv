"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pill } from "@/components/ui/kit";
import { DELIVERY_TYPE_LABELS, fmtDate, fmtUF } from "@/lib/catalogs";

interface Step {
  id: string;
  name: string;
  order: number;
  completedAt: string | null;
}

interface Project {
  id: string;
  name: string;
  type: string;
  unitNumber: string | null;
  hasStorage: boolean;
  storageNumber: string | null;
  hasParking: boolean;
  parkingNumber: string | null;
  deliveryDate: string | null;
  deliveryType: "INMEDIATA" | "FUTURA" | null;
  precioListaUF: number | null;
  status: { name: string; color: string };
  proyecto: { name: string; comuna: string | null; deliveryType: "INMEDIATA" | "FUTURA" | null; inmobiliaria: { name: string } } | null;
  client?: { executive: { name: string } | null } | null;
  steps: Step[];
}

interface Doc {
  id: string;
  title: string;
  status: string;
  kind: "REQUESTED" | "SHARED";
  reviewNote: string | null;
}

function unitTitle(p: Project) {
  const tipo = p.type === "Departamento" ? "Depto" : p.type;
  const unidad = p.unitNumber ? `${tipo} ${p.unitNumber}` : p.name;
  return p.proyecto ? `${unidad} · ${p.proyecto.name}${p.proyecto.comuna ? `, ${p.proyecto.comuna}` : ""}` : unidad;
}

/** Línea de avance como en la maqueta: pasos hechos en azul, el actual con anillo y los siguientes en gris. */
function Stepper({ steps }: { steps: Step[] }) {
  const current = steps.findIndex((s) => !s.completedAt);
  return (
    <div className="overflow-x-auto">
      <ol className="flex min-w-[560px] px-2">
        {steps.map((s, i) => {
          const done = !!s.completedAt;
          const isCurrent = i === current;
          const lineDone = i < (current === -1 ? steps.length : current);
          return (
            <li key={s.id} className="flex-1 flex flex-col items-center relative">
              {i > 0 && (
                <span
                  className={`absolute top-[7px] right-1/2 w-full h-[3px] -z-0 ${lineDone || done ? "bg-brand" : "bg-[#e3e8f0]"}`}
                />
              )}
              <span
                className={`relative z-10 w-4 h-4 rounded-full ${
                  isCurrent
                    ? "bg-white border-[3px] border-brand"
                    : done
                      ? "bg-brand"
                      : "bg-[#e3e8f0]"
                }`}
              />
              <span
                className={`mt-1.5 text-[12px] text-center leading-tight px-1 ${
                  isCurrent ? "text-navy font-semibold" : done ? "text-brand" : "text-slate-400"
                }`}
              >
                {s.name}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function PortalPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/projects").then((r) => r.json()),
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/documents").then((r) => r.json()).catch(() => []),
    ])
      .then(([p, u, d]) => {
        setProjects(Array.isArray(p) ? p : []);
        setUserName(u.name ?? "");
        setDocs(Array.isArray(d) ? d : []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-brand-100 border-t-brand rounded-full animate-spin" />
      </div>
    );
  }

  const requested = docs.filter((d) => d.kind !== "SHARED");
  const pendientes = requested.filter((d) => d.status === "PENDING" || d.status === "REJECTED");
  const observados = requested.filter((d) => d.status === "REJECTED");
  const asesor = projects.find((p) => p.client?.executive)?.client?.executive?.name;
  const firstName = userName.split(" ")[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading font-semibold text-navy text-[1.65rem]">Hola, {firstName}</h1>
          <p className="text-[15px] text-slate-500 mt-0.5">
            {projects.length === 0
              ? "Aún no tienes departamentos asignados."
              : `Tienes ${projects.length} ${projects.length === 1 ? "departamento" : "departamentos"} en proceso.`}
            {asesor ? ` Tu asesor es ${asesor}.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/portal/estado-situacion" className="btn-outline inline-flex items-center h-10 border bg-white text-[14px] hover:bg-slate-50">
            Estado de Situación
          </Link>
          <Link href="/portal/documentos" className="btn-brand inline-flex items-center h-10">
            Completar pendientes ({pendientes.length})
          </Link>
        </div>
      </div>

      {observados.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[#f3d98b] bg-[#fdf8e7] px-5 py-4">
          <svg className="w-5 h-5 text-navy flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <div className="flex-1 min-w-[200px]">
            <p className="font-semibold text-navy text-[15px]">
              Tienes {observados.length} {observados.length === 1 ? "documento por corregir" : "documentos por corregir"}
            </p>
            <p className="text-[13px] text-slate-600">
              {observados.map((d) => `${d.title}${d.reviewNote ? ` (${d.reviewNote})` : ""}`).join(" · ")}
            </p>
          </div>
          <Link href="/portal/documentos" className="btn-outline inline-flex items-center h-10 border bg-white text-[14px] hover:bg-slate-50">
            Ir a documentos
          </Link>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="bg-white rounded-xl border p-10 text-center">
          <p className="text-slate-500 text-sm">No tienes departamentos asignados aún.</p>
          <p className="text-slate-400 text-xs mt-1">Contacta a tu asesor para más información.</p>
        </div>
      ) : (
        projects.map((p) => {
          const total = p.steps.length;
          const hechos = p.steps.filter((s) => s.completedAt).length;
          const avance = total > 0 ? Math.round((hechos / total) * 100) : 0;
          const proximo = p.steps.find((s) => !s.completedAt);
          const entrega = p.deliveryType ?? p.proyecto?.deliveryType ?? null;
          const detalle = [
            p.proyecto?.inmobiliaria.name,
            entrega ? DELIVERY_TYPE_LABELS[entrega] : null,
            p.precioListaUF ? fmtUF(p.precioListaUF) : null,
            p.hasParking && p.parkingNumber ? `Estacionamiento ${p.parkingNumber}` : null,
            p.hasStorage && p.storageNumber ? `Bodega ${p.storageNumber}` : null,
          ].filter(Boolean);
          return (
            <section key={p.id} className="bg-white rounded-xl border px-5 py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading font-semibold text-navy text-[17px]">{unitTitle(p)}</h2>
                  {detalle.length > 0 && <p className="text-[13px] text-slate-500">{detalle.join(" · ")}</p>}
                </div>
                <Pill color={p.status.color}>{p.status.name}</Pill>
              </div>

              {total > 0 && (
                <div className="mt-5">
                  <Stepper steps={p.steps} />
                </div>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-[1.6fr_1fr_1.3fr] items-center rounded-lg bg-[#f6f8fb] px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500">Próximo paso</p>
                  <p className="text-[15px] font-medium text-navy">
                    {proximo ? proximo.name : total > 0 ? "Proceso completado" : "Tu asesor definirá los pasos"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{entrega === "FUTURA" ? "Entrega estimada" : "Fecha estimada"}</p>
                  <p className="text-[15px] font-medium text-navy">{fmtDate(p.deliveryDate)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Avance {avance}%</p>
                  <div className="mt-1.5 h-2 rounded-full bg-[#e3e8f0] overflow-hidden">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${avance}%` }} />
                  </div>
                </div>
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
