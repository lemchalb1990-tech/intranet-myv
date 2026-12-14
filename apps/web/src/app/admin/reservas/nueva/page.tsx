"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";
import PreReservaForm, { emptyPreReserva, preReservaPayload } from "@/components/reservas/PreReservaForm";
import { PageHeader, Spinner, api } from "@/components/ui/kit";

function NuevaPreReserva() {
  const params = useSearchParams();
  const router = useRouter();
  const clientId = params.get("clientId") ?? "";

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <PageHeader
        back={clientId ? `/admin/clientes/${clientId}` : "/admin/reservas"}
        title="Nueva pre-reserva"
        subtitle="Al guardar se solicitan los requisitos de la 1.ª fase y se avisa por correo a ventas y al gerente de ventas."
      />
      <PreReservaForm
        initial={emptyPreReserva(clientId)}
        lockClient={!!clientId}
        submitLabel="Crear pre-reserva"
        onSubmit={async (v) => {
          const r = await api<{ id: string }>("/api/reservas", { method: "POST", json: preReservaPayload(v) });
          router.push(`/admin/reservas/${r.id}`);
        }}
      />
    </div>
  );
}

export default function NuevaPreReservaPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <NuevaPreReserva />
    </Suspense>
  );
}
