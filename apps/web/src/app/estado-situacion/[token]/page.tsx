"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import EstadoForm, { type EstadoChange } from "@/components/estado/EstadoForm";
import Credit from "@/components/ui/Credit";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { CONSENT_TEXT, type EstadoData } from "@/lib/estado-situacion";

interface Estado { data: EstadoData; clientName: string | null; completedAt: string | null; changes: EstadoChange[] }

/** Link personal: la persona completa su Estado de Situación sin iniciar sesión. */
export default function EstadoSituacionLinkPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<Estado | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api<Estado>(`/api/public/estado-situacion/${token}`).then(setState).catch((e) => setError(e.message));
  }, [token]);

  const nombre = state?.clientName ?? (state?.data as { titular?: { nombre?: string } } | undefined)?.titular?.nombre ?? "";

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="bg-white border-b-2 border-brand">
        <div className="max-w-[1180px] mx-auto px-5 h-16 flex items-center gap-4">
          <img src="/brand/mv-isotipo.png" alt="M&V" className="h-7 w-auto" />
          <span className="font-heading font-semibold text-navy text-[17px]">Estado de Situación</span>
          <span className="flex-1" />
          {nombre && (
            <span className="flex items-center gap-2.5 text-sm text-navy">
              <span className="w-8 h-8 rounded-full bg-brand text-white grid place-items-center text-xs font-semibold">
                {nombre.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase()}
              </span>
              <span className="hidden sm:inline font-medium">{nombre.split(/\s+/).slice(0, 2).join(" ")}</span>
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1180px] mx-auto px-4 sm:px-5 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold text-navy">Estado de Situación</h1>
            <p className="text-[13px] text-slate-500 mt-0.5">Completa por partes · se guarda en cada paso · cada cambio queda en el historial</p>
          </div>
          <button
            type="button"
            onClick={() => { navigator.clipboard?.writeText(window.location.href).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
            className="text-xs text-brand hover:underline"
            title="Guárdalo para volver cuando quieras"
          >
            {copied ? "Link copiado" : "Copiar mi link personal"}
          </button>
        </div>
        {error && <Alert>{error}</Alert>}
        {!state && !error && <Spinner />}
        {state && (
          <EstadoForm
            initial={state.data ?? {}}
            requireConsent
            consentText={CONSENT_TEXT}
            history={state.changes ?? []}
            completedAt={state.completedAt}
            onSave={async (data, { complete, consent }) => {
              const r = await api<{ changes: EstadoChange[] }>(`/api/public/estado-situacion/${token}`, { method: "PUT", json: { data, complete, consent } });
              return r.changes;
            }}
          />
        )}
      </main>
      <footer className="py-5 text-slate-400">
        <Credit className="text-center" />
      </footer>
    </div>
  );
}
