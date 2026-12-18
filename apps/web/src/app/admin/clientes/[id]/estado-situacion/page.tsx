"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import EstadoForm from "@/components/estado/EstadoForm";
import { Alert, Btn, Card, PageHeader, Spinner, api } from "@/components/ui/kit";
import { usePermissions } from "@/hooks/usePermissions";
import { formatRut } from "@/lib/rut";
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
    <div className="space-y-4">
      <PageHeader
        back={`/admin/clientes/${id}`}
        title="Estado de Situación"
        subtitle={`RUT ${formatRut(estado.rut)} · actualizado ${new Date(estado.updatedAt).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}${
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
        initial={estado.data ?? {}}
        history={estado.changes}
        completedAt={estado.completedAt}
        readOnly={!can("clients.edit")}
        onSave={async (data) => {
          const r = await api<Estado>(`/api/clients/${id}/estado-situacion`, { method: "PUT", json: { data } });
          setEstado(r);
          return r.changes;
        }}
      />

    </div>
  );
}
