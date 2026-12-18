"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import EstadoForm from "@/components/estado/EstadoForm";
import { Alert, Card, LinkBtn, PageHeader, Spinner, api } from "@/components/ui/kit";
import { usePermissions } from "@/hooks/usePermissions";
import { formatRut } from "@/lib/rut";
import type { EstadoData } from "@/lib/estado-situacion";

interface Change { id: string; label: string; oldValue: string | null; newValue: string | null; changedByName: string; changedAt: string }
interface Estado {
  id: string; rut: string; clientId: string | null; data: EstadoData; createdAt: string; updatedAt: string;
  completedAt: string | null; changes: Change[]; shareUrl: string | null;
}

const fechaHora = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Un Estado de Situación (incluidos los del link público sin cuenta) con su historial completo. */
export default function EstadoDetallePage() {
  const { id } = useParams<{ id: string }>();
  const { can, loaded } = usePermissions();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api<Estado>(`/api/estados-situacion/${id}`).then(setEstado).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!estado || !loaded) return <Spinner />;
  const titular = (estado.data as { titular?: { nombre?: string } }).titular;

  return (
    <div className="space-y-4">
      <PageHeader
        back="/admin/estados-situacion"
        title={`Estado de Situación · ${titular?.nombre ?? formatRut(estado.rut)}`}
        subtitle={`RUT ${formatRut(estado.rut)} · recibido ${fechaHora(estado.createdAt)} · actualizado ${fechaHora(estado.updatedAt)}${estado.completedAt ? ` · completado ${fechaHora(estado.completedAt)}` : " · en curso"}`}
        actions={estado.clientId ? <LinkBtn href={`/admin/clientes/${estado.clientId}`}>Ver ficha del cliente</LinkBtn> : undefined}
      />
      {!estado.clientId && (
        <Alert kind="info">
          Esta persona aún no es cliente. Al crearla como cliente con el mismo RUT, este Estado de Situación queda asociado automáticamente.
        </Alert>
      )}
      {estado.shareUrl && (
        <Card title="Link personal (para que la persona siga completándolo)">
          <code className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 break-all">{estado.shareUrl}</code>
        </Card>
      )}

      <EstadoForm
        key={version}
        initial={estado.data ?? {}}
        readOnly={!can("clients.edit")}
        onSave={async (data) => {
          const r = await api<Estado>(`/api/estados-situacion/${id}`, { method: "PUT", json: { data } });
          setEstado(r);
          setVersion((v) => v + 1);
        }}
      />

      <Card title={`Historial de cambios (${estado.changes.length})`}>
        {estado.changes.length === 0 ? (
          <p className="text-sm text-slate-400">Sin cambios registrados.</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-1.5 pr-3">Fecha</th>
                <th className="py-1.5 pr-3">Quién</th>
                <th className="py-1.5 pr-3">Campo</th>
                <th className="py-1.5 pr-3">Valor anterior</th>
                <th className="py-1.5">Valor nuevo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {estado.changes.map((c) => (
                <tr key={c.id}>
                  <td className="py-1 pr-3 whitespace-nowrap text-slate-500">{fechaHora(c.changedAt)}</td>
                  <td className="py-1 pr-3">{c.changedByName}</td>
                  <td className="py-1 pr-3 text-slate-700">{c.label}</td>
                  <td className="py-1 pr-3 text-slate-400 line-through">{c.oldValue ?? "—"}</td>
                  <td className="py-1 text-slate-800">{c.newValue ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
