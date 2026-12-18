"use client";

import { useEffect, useState } from "react";
import EstadoForm, { type EstadoChange } from "@/components/estado/EstadoForm";
import { Alert, Spinner, api } from "@/components/ui/kit";
import type { EstadoData } from "@/lib/estado-situacion";

export default function PortalEstadoSituacionPage() {
  const [data, setData] = useState<{ data: EstadoData; completedAt: string | null; changes: EstadoChange[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: EstadoData; completedAt: string | null; changes: EstadoChange[] }>("/api/portal/estado-situacion").then(setData).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Mi Estado de Situación</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Uno para todas tus operaciones · puedes editarlo cuando quieras · cada cambio queda en el historial
        </p>
      </div>
      {error && <Alert>{error}</Alert>}
      {!data && !error && <Spinner />}
      {data && (
        <EstadoForm
          initial={data.data ?? {}}
          history={data.changes ?? []}
          completedAt={data.completedAt}
          onSave={async (d, { complete }) => {
            const r = await api<{ changes: EstadoChange[] }>("/api/portal/estado-situacion", { method: "PUT", json: { data: d, complete } });
            return r.changes;
          }}
        />
      )}
    </div>
  );
}
