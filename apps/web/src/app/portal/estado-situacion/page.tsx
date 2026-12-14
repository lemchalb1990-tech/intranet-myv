"use client";

import { useEffect, useState } from "react";
import EstadoForm from "@/components/estado/EstadoForm";
import { Alert, Spinner, api } from "@/components/ui/kit";
import type { EstadoData } from "@/lib/estado-situacion";

export default function PortalEstadoSituacionPage() {
  const [data, setData] = useState<EstadoData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ data: EstadoData }>("/api/portal/estado-situacion").then((r) => setData(r.data ?? {})).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Mi Estado de Situación</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Mantenlo actualizado: con él evaluamos tu crédito. Cada cambio queda registrado.
        </p>
      </div>
      {error && <Alert>{error}</Alert>}
      {!data && !error && <Spinner />}
      {data && (
        <EstadoForm
          initial={data}
          onSave={async (d, { complete }) => {
            await api("/api/portal/estado-situacion", { method: "PUT", json: { data: d, complete } });
          }}
        />
      )}
    </div>
  );
}
