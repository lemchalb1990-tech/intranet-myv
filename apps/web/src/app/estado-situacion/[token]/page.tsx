"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import EstadoForm from "@/components/estado/EstadoForm";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { CONSENT_TEXT, type EstadoData } from "@/lib/estado-situacion";

/** Link compartible: el cliente completa su Estado de Situación sin iniciar sesión. */
export default function EstadoSituacionLinkPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<{ data: EstadoData; clientName: string | null } | null>(null);
  const [error, setError] = useState("");
  const [platform, setPlatform] = useState("M&V Gestión Inteligente");

  useEffect(() => {
    api<{ data: EstadoData; clientName: string | null }>(`/api/public/estado-situacion/${token}`)
      .then(setState)
      .catch((e) => setError(e.message));
    fetch("/api/public/settings").then((r) => r.json()).then((s) => s.platformName && setPlatform(s.platformName)).catch(() => {});
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <p className="text-sm font-semibold text-slate-800">{platform}</p>
          <h1 className="text-xl font-semibold text-slate-800 mt-1">Estado de Situación</h1>
          {state?.clientName && <p className="text-sm text-slate-500">{state.clientName}</p>}
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {error && <Alert>{error}</Alert>}
        {!state && !error && <Spinner />}
        {state && (
          <>
            <Alert kind="info">
              Completa todos los campos que puedas, en mayúsculas cuando corresponda. Detalla tus deudas con el valor de
              la cuota y cuántas te quedan. Puedes guardar y volver a este link cuando quieras.
            </Alert>
            <EstadoForm
              initial={state.data ?? {}}
              requireConsent
              consentText={CONSENT_TEXT}
              onSave={async (data, { complete, consent }) => {
                await api(`/api/public/estado-situacion/${token}`, { method: "PUT", json: { data, complete, consent } });
              }}
            />
          </>
        )}
      </main>
    </div>
  );
}
