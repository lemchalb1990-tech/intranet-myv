"use client";

import { useEffect, useState } from "react";
import { Alert, Card, PageHeader, Spinner, api, inputCls } from "@/components/ui/kit";
import { CONTENT_TYPE_LABELS } from "@/lib/catalogs";
import { ROLE_LABELS, STAFF_ROLES, type AnyRole } from "@/lib/permissions";
import { guidesFor } from "@/lib/training-guides";

interface Item {
  id: string;
  code: string | null;
  title: string;
  type: keyof typeof CONTENT_TYPE_LABELS;
  description: string | null;
  url: string | null;
  fileUrl: string | null;
  fileName: string | null;
  trainingRoles: string[];
}

/** Convierte un link de YouTube o Vimeo en su versión para incrustar. */
function embedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export default function CapacitacionPage() {
  const [data, setData] = useState<{ role: AnyRole; isAdmin: boolean; items: Item[] } | null>(null);
  const [role, setRole] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ role: AnyRole; isAdmin: boolean; items: Item[] }>(`/api/capacitacion${role ? `?role=${role}` : ""}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [role]);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Spinner />;

  const viewRole = role || (data.isAdmin ? "ADMIN" : data.role);
  const guides = guidesFor(viewRole);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <PageHeader
        title="Capacitación"
        subtitle={`Guía de uso y videos para el perfil ${ROLE_LABELS[viewRole as AnyRole] ?? viewRole}.`}
      />
      {data.isAdmin && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">Ver como:</span>
          <select className={`${inputCls} w-auto`} value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Todos los perfiles</option>
            {STAFF_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </div>
      )}

      <Card title="Videos y material">
        {data.items.length === 0 ? (
          <p className="text-sm text-slate-400">
            Aún no hay videos de capacitación para este perfil.
            {data.isAdmin && " Cárgalos en Biblioteca y marca los perfiles en \"Capacitación para\"."}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.items.map((i) => {
              const embed = i.url ? embedUrl(i.url) : null;
              const link = i.url || i.fileUrl;
              const isVideoFile = !!i.fileUrl && /\.mp4$/i.test(i.fileName ?? i.fileUrl);
              return (
                <div key={i.id} className="border border-slate-200 rounded-lg overflow-hidden">
                  {embed ? (
                    <iframe src={embed} title={i.title} className="w-full aspect-video" allow="encrypted-media; picture-in-picture; fullscreen" />
                  ) : isVideoFile ? (
                    <video src={i.fileUrl!} controls className="w-full aspect-video bg-black" />
                  ) : null}
                  <div className="p-3">
                    <p className="text-xs text-slate-400">{CONTENT_TYPE_LABELS[i.type]}{i.code ? ` · ${i.code}` : ""}</p>
                    <p className="text-sm font-medium text-slate-800">{i.title}</p>
                    {i.description && <p className="text-xs text-slate-500 mt-1">{i.description}</p>}
                    {link && !embed && !isVideoFile && (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-700 underline mt-1 inline-block">Abrir {i.fileName ?? "link"}</a>
                    )}
                    {data.isAdmin && !role && (
                      <p className="text-xs text-slate-400 mt-1">Para: {i.trainingRoles.map((r) => ROLE_LABELS[r as AnyRole] ?? r).join(", ")}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        {guides.map((g) => (
          <Card key={g.title} title={g.title}>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-700">
              {g.steps.map((s, k) => <li key={k}>{s}</li>)}
            </ol>
          </Card>
        ))}
      </div>
    </div>
  );
}
