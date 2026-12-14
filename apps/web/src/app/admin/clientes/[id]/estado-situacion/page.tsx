"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import EstadoForm from "@/components/estado/EstadoForm";
import { Alert, Btn, Card, PageHeader, Spinner, api } from "@/components/ui/kit";
import { usePermissions } from "@/hooks/usePermissions";
import type { EstadoData } from "@/lib/estado-situacion";

interface Change {
  id: string;
  label: string;
  oldValue: string | null;
  newValue: string | null;
  changedByName: string;
  changedAt: string;
}
interface Estado {
  id: string;
  rut: string;
  data: EstadoData;
  updatedAt: string;
  completedAt: string | null;
  changes: Change[];
  shareUrl: string | null;
}

export default function EstadoSituacionAdminPage() {
  const { id } = useParams<{ id: string }>();
  const { can, loaded } = usePermissions();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [error, setError] = useState("");
  const [linkMsg, setLinkMsg] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    api<Estado>(`/api/clients/${id}/estado-situacion`).then(setEstado).catch((e) => setError(e.message));
  }, [id]);

  async function share(action: "share" | "sendLink") {
    setLinkMsg("");
    try {
      const r = await api<{ shareUrl: string }>(`/api/clients/${id}/estado-situacion`, { method: "POST", json: { action } });
      setEstado((e) => (e ? { ...e, shareUrl: r.shareUrl } : e));
      if (action === "sendLink") setLinkMsg("Link enviado por correo al cliente.");
      else {
        await navigator.clipboard?.writeText(r.shareUrl).catch(() => {});
        setLinkMsg("Link copiado al portapapeles.");
      }
    } catch (e) {
      setLinkMsg((e as Error).message);
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (!estado || !loaded) return <Spinner />;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <PageHeader
        back={`/admin/clientes/${id}`}
        title="Estado de Situación"
        subtitle={`RUT ${estado.rut} · actualizado ${new Date(estado.updatedAt).toLocaleString("es-CL")}${
          estado.completedAt ? ` · completado por el cliente el ${new Date(estado.completedAt).toLocaleDateString("es-CL")}` : ""
        }`}
      />

      {can("clients.edit") && (
        <Card title="Link para que el cliente lo complete sin iniciar sesión">
          <div className="flex flex-wrap items-center gap-2">
            {estado.shareUrl && <code className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 break-all">{estado.shareUrl}</code>}
            <Btn variant="secondary" onClick={() => share("share")}>{estado.shareUrl ? "Copiar link" : "Generar link"}</Btn>
            <Btn variant="secondary" onClick={() => share("sendLink")}>Enviar link por correo</Btn>
          </div>
          {linkMsg && <p className="text-xs text-slate-500 mt-2">{linkMsg}</p>}
        </Card>
      )}

      <EstadoForm
        key={version}
        initial={estado.data ?? {}}
        readOnly={!can("clients.edit")}
        onSave={async (data) => {
          const r = await api<Estado>(`/api/clients/${id}/estado-situacion`, { method: "PUT", json: { data } });
          setEstado(r);
          setVersion((v) => v + 1);
        }}
      />

      <Card title={`Historial de cambios (${estado.changes.length})`}>
        {estado.changes.length === 0 ? (
          <p className="text-sm text-slate-400">Sin cambios registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Quién</th>
                  <th className="py-2 pr-3">Campo</th>
                  <th className="py-2 pr-3">Valor anterior</th>
                  <th className="py-2">Valor nuevo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {estado.changes.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 pr-3 whitespace-nowrap text-slate-500">{new Date(c.changedAt).toLocaleString("es-CL")}</td>
                    <td className="py-1.5 pr-3">{c.changedByName}</td>
                    <td className="py-1.5 pr-3 text-slate-700">{c.label}</td>
                    <td className="py-1.5 pr-3 text-slate-400 line-through">{c.oldValue ?? "—"}</td>
                    <td className="py-1.5 text-slate-800">{c.newValue ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
