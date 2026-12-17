"use client";

import { useEffect, useState, useRef } from "react";
import { DocumentStatusBadge } from "@/components/ui/Badge";
import Link from "next/link";
import { format } from "date-fns";
import { es } from "date-fns/locale";

interface Doc {
  id: string;
  title: string;
  status: string;
  requestNote: string | null;
  reviewNote: string | null;
  fileName: string | null;
  fileUrl: string | null;
  createdAt: string;
  uploadedAt: string | null;
  kind: "REQUESTED" | "SHARED";
  category: string | null;
  phase: number | null;
  project: { name: string; unitNumber: string | null } | null;
  requirement: { content: { id: string; title: string; type: string; url: string | null; fileUrl: string | null; isActive: boolean } | null } | null;
}

export default function DocumentosPortalPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function load() {
    fetch("/api/documents")
      .then((r) => r.json())
      .then((d) => setDocs(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  const shared = docs.filter((d) => d.kind === "SHARED");
  // Primero lo que falta subir o corregir, luego lo recibido y lo aprobado (como en la maqueta).
  const rank: Record<string, number> = { REJECTED: 0, PENDING: 1, UPLOADED: 2, APPROVED: 3 };
  const requested = docs
    .filter((d) => d.kind !== "SHARED")
    .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
  const aprobados = requested.filter((d) => d.status === "APPROVED").length;
  const pct = requested.length ? Math.round((aprobados / requested.length) * 100) : 0;
  const selected = requested.find((d) => d.id === selectedId) ?? requested.find((d) => d.status !== "APPROVED") ?? null;

  function choose(id: string) {
    setSelectedId(id);
    setFile(null);
    setMsg(null);
  }

  async function send() {
    if (!selected || !file) return;
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch(`/api/documents/${selected.id}/upload`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ kind: "error", text: data.error ?? "No se pudo subir el archivo" });
      } else {
        setMsg({ kind: "ok", text: "Documento enviado a revisión." });
        setFile(null);
        load();
      }
    } catch {
      setMsg({ kind: "error", text: "Error de conexión. Intenta nuevamente." });
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-brand-100 border-t-brand rounded-full animate-spin" />
      </div>
    );
  }

  const guide = selected?.requirement?.content?.isActive ? selected.requirement.content : null;
  const guideUrl = guide ? guide.url || guide.fileUrl : null;
  const canUpload = !!selected && selected.status !== "APPROVED";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>Mis documentos</h1>
          <p className="text-[14px] text-slate-500 mt-0.5">
            Sube lo que te pedimos. Junto a cada documento está su guía o video para obtenerlo.
          </p>
        </div>
        {requested.length > 0 && (
          <div className="w-[280px]">
            <div className="flex justify-between text-[13px]">
              <span className="font-semibold text-navy">{aprobados} de {requested.length} aprobados</span>
              <span className="text-slate-500">{pct}%</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-[#e3e8f0] overflow-hidden">
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>

      {requested.length === 0 ? (
        <div className="bg-white rounded-xl border p-10 text-center">
          <p className="text-slate-500 text-sm">No tienes documentos solicitados aún.</p>
          <p className="text-slate-400 text-xs mt-1">Tu asesor te avisará por correo cuando necesite alguno.</p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px] items-start">
          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-[#eef1f5] text-left">
                  <th className="px-5 py-3">Documento</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Detalle</th>
                  <th className="px-3 py-3">Cómo obtenerlo</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef1f5]">
                {requested.map((d) => {
                  const g = d.requirement?.content?.isActive ? d.requirement.content : null;
                  const gUrl = g ? g.url || g.fileUrl : null;
                  const detalle =
                    d.status === "REJECTED" && d.reviewNote
                      ? d.reviewNote
                      : d.status === "UPLOADED"
                        ? `Recibido${d.uploadedAt ? ` el ${format(new Date(d.uploadedAt), "dd-MM-yyyy")}` : ""}`
                        : d.requestNote || "—";
                  return (
                    <tr
                      key={d.id}
                      onClick={() => choose(d.id)}
                      className={`cursor-pointer ${selected?.id === d.id ? "bg-brand-50/60" : "hover:bg-[#f8fafc]"}`}
                    >
                      <td className="px-5 py-3.5 font-medium text-navy">
                        {d.title}
                        {d.project && (
                          <span className="block text-xs font-normal text-slate-400">
                            {d.project.name}
                            {d.phase ? ` · ${d.phase === 1 ? "1.ª" : "2.ª"} fase` : ""}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5"><DocumentStatusBadge status={d.status} /></td>
                      <td className={`px-3 py-3.5 max-w-[220px] ${d.status === "REJECTED" ? "text-amber-800" : "text-slate-500"}`}>{detalle}</td>
                      <td className="px-3 py-3.5">
                        {gUrl ? (
                          <a
                            href={gUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-brand-50 text-brand text-xs font-semibold"
                          >
                            {g?.type === "VIDEO" ? "▶ Video" : "Guía"}
                          </a>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {d.status !== "APPROVED" && (
                          <button
                            onClick={(e) => { e.stopPropagation(); choose(d.id); }}
                            className="btn-outline border bg-white h-8 text-[13px] hover:bg-slate-50"
                          >
                            {d.status === "PENDING" ? "Subir" : "Reemplazar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selected && (
            <aside className="bg-white rounded-xl border px-5 py-5 space-y-4 lg:sticky lg:top-4">
              <h2 className="font-heading font-semibold text-[17px]">{selected.title}</h2>

              {guide && guideUrl ? (
                <a
                  href={guideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl px-4 pt-10 pb-4 text-white bg-[linear-gradient(160deg,#192d50_0%,#0b55a0_100%)]"
                >
                  <span className="mx-auto mb-3 w-12 h-12 rounded-full bg-white flex items-center justify-center text-brand text-lg">
                    {guide.type === "VIDEO" ? "▶" : "📄"}
                  </span>
                  <span className="block font-semibold text-[15px]">{guide.title}</span>
                  <span className="block text-xs text-white/75">{guide.type === "VIDEO" ? "Video" : "Guía"} · cómo obtener este documento</span>
                </a>
              ) : (
                <p className="text-[13px] text-slate-500 rounded-lg bg-[#f6f8fb] px-3 py-2.5">
                  Pronto tendrás aquí la guía o el video para obtener este documento.
                </p>
              )}

              {selected.requestNote && <p className="text-[14px] text-[#1f2a3d] leading-relaxed">{selected.requestNote}</p>}
              {selected.status === "REJECTED" && selected.reviewNote && (
                <p className="text-[13px] rounded-lg bg-[#fdf8e7] border border-[#f3d98b] px-3 py-2 text-amber-900">
                  <strong>Observación:</strong> {selected.reviewNote}
                </p>
              )}
              {selected.fileName && selected.fileUrl && (
                <a href={selected.fileUrl} target="_blank" rel="noopener noreferrer" className="block text-[13px] text-brand hover:underline">
                  Archivo enviado: {selected.fileName}
                </a>
              )}

              {canUpload ? (
                <>
                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      const f = e.dataTransfer.files[0];
                      if (f) setFile(f);
                    }}
                    onClick={() => inputRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed px-4 py-7 text-center cursor-pointer transition ${
                      dragging ? "border-brand bg-brand-50" : "border-[#d5dbe5] hover:border-brand/50"
                    }`}
                  >
                    <svg className="w-5 h-5 mx-auto text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 16V4m0 0l-4 4m4-4l4 4M4 20h16" />
                    </svg>
                    <p className="mt-2 text-[13px] text-slate-500">
                      {file ? <span className="text-navy font-medium">{file.name}</span> : "Arrastra el archivo aquí o haz clic · PDF o imagen · máx. 10 MB"}
                    </p>
                    <input
                      ref={inputRef}
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = ""; }}
                    />
                  </div>
                  <button onClick={send} disabled={!file || uploading} className="btn-brand w-full h-10 disabled:opacity-50">
                    {uploading ? "Enviando..." : "Enviar a revisión"}
                  </button>
                </>
              ) : (
                <p className="text-[13px] text-emerald-700">Documento aprobado. No necesitas hacer nada más.</p>
              )}
              {msg && (
                <p className={`text-[13px] ${msg.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</p>
              )}
            </aside>
          )}
        </div>
      )}

      {shared.length > 0 && (
        <section className="bg-white rounded-xl border">
          <h2 className="font-heading font-semibold text-[17px] px-5 pt-5 pb-3">Documentos de tu compra</h2>
          <div className="divide-y divide-[#eef1f5] border-t border-[#eef1f5]">
            {shared.map((d) => (
              <a key={d.id} href={d.fileUrl ?? "#"} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#f8fafc]">
                <div>
                  <p className="text-sm font-medium text-navy">{d.title}</p>
                  <p className="text-xs text-slate-400">
                    {d.project ? `${d.project.name}${d.project.unitNumber ? ` ${d.project.unitNumber}` : ""} · ` : ""}
                    {format(new Date(d.uploadedAt ?? d.createdAt), "d MMM yyyy", { locale: es })}
                  </p>
                </div>
                <span className="text-[13px] font-semibold text-brand">Ver / descargar</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-slate-400">
        ¿Dudas con algún documento? Escríbele a tu asesor o revisa <Link href="/portal" className="text-brand hover:underline">tus operaciones</Link>.
      </p>
    </div>
  );
}
