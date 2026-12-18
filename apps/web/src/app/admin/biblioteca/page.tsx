"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Field, Modal, PageHeader, Spinner, api, inputCls, Pager, usePaged } from "@/components/ui/kit";
import { CONTENT_TYPE_LABELS } from "@/lib/catalogs";
import { usePermissions } from "@/hooks/usePermissions";
import { ROLE_LABELS, STAFF_ROLES, type AnyRole } from "@/lib/permissions";

interface Item {
  id: string;
  code: string | null;
  title: string;
  type: keyof typeof CONTENT_TYPE_LABELS;
  description: string | null;
  url: string | null;
  fileUrl: string | null;
  fileName: string | null;
  version: number;
  isActive: boolean;
  trainingRoles: string[];
  updatedByName: string | null;
  updatedAt: string;
  versions: { id: string; version: number; url: string | null; fileUrl: string | null; fileName: string | null; changedByName: string | null; changedAt: string }[];
  requirements: { id: string; name: string; phase: number }[];
}

export default function BibliotecaPage() {
  const { can } = usePermissions();
  const [items, setItems] = useState<Item[] | null>(null);
  const [edit, setEdit] = useState<Item | "new" | null>(null);
  const [filter, setFilter] = useState<"" | "sin" | "capacitacion" | keyof typeof CONTENT_TYPE_LABELS>("");
  const [error, setError] = useState("");

  const load = () => api<Item[]>("/api/contenidos").then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const list = (items ?? []).filter((i) =>
    filter === "" ? true : filter === "sin" ? !i.url && !i.fileUrl : filter === "capacitacion" ? i.trainingRoles.length > 0 : i.type === filter
  );
  const missing = (items ?? []).filter((i) => !i.url && !i.fileUrl).length;
  const paged = usePaged(list, 15);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Biblioteca de videos, guías y documentos"
        subtitle="MYV carga y reemplaza su contenido sin programar. Reemplazar un video o guía lo actualiza en todos los lugares donde aparece y guarda la versión anterior."
        actions={can("content.manage") && <Btn onClick={() => setEdit("new")}>Nuevo contenido</Btn>}
      />
      <div className="flex flex-wrap gap-1 bg-slate-100 rounded-lg p-1 w-fit text-sm">
        {([["", "Todos"], ["sin", `Sin cargar (${missing})`], ["VIDEO", "Videos"], ["GUIA", "Guías"], ["DOCUMENTO", "Documentos"], ["capacitacion", "Capacitación del equipo"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-md ${filter === k ? "bg-white shadow-sm text-slate-800 font-medium" : "text-slate-500"}`}>{l}</button>
        ))}
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        {!items ? <Spinner /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left text-xs text-slate-500 uppercase tracking-wide">
                <th className="px-3 py-3">Código</th>
                <th className="px-3 py-3">Contenido</th>
                <th className="px-3 py-3">Tipo</th>
                <th className="px-3 py-3">Se muestra en</th>
                <th className="px-3 py-3">Versión</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.pageRows.map((i) => {
                const link = i.url || i.fileUrl;
                return (
                  <tr key={i.id} className={i.isActive ? "" : "opacity-50"}>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">{i.code ?? "—"}</td>
                    <td className="px-3 py-2">
                      <p className="text-slate-800">{i.title}</p>
                      {link ? (
                        <a href={link} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-700 hover:underline">{i.fileName ?? i.url}</a>
                      ) : (
                        <p className="text-xs text-amber-600">Sin cargar: se muestra solo la descripción del documento</p>
                      )}
                    </td>
                    <td className="px-3 py-2">{CONTENT_TYPE_LABELS[i.type]}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">
                      {i.trainingRoles.length > 0 && (
                        <p className="text-violet-700">Capacitación: {i.trainingRoles.map((r) => ROLE_LABELS[r as AnyRole] ?? r).join(", ")}</p>
                      )}
                      {i.requirements.length ? i.requirements.map((r) => r.name).slice(0, 3).join(", ") + (i.requirements.length > 3 ? ` y ${i.requirements.length - 3} más` : "") : "—"}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">v{i.version}{i.updatedByName ? ` · ${i.updatedByName}` : ""}</td>
                    <td className="px-3 py-2 text-right">
                      {can("content.manage") && <Btn variant="ghost" onClick={() => setEdit(i)}>Editar</Btn>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {items && <Pager {...paged} />}
      </div>
      {edit && <EditModal item={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function EditModal({ item, onClose, onSaved }: { item: Item | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    code: item?.code ?? "",
    title: item?.title ?? "",
    type: item?.type ?? "VIDEO",
    description: item?.description ?? "",
    url: item?.url ?? "",
    isActive: item?.isActive ?? true,
    trainingRoles: item?.trainingRoles ?? ([] as string[]),
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      let id = item?.id;
      if (!id) {
        const created = await api<{ id: string }>("/api/contenidos", { method: "POST", json: f });
        id = created.id;
      }
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, String(v)));
      if (file) fd.append("file", file);
      await api(`/api/contenidos/${id}`, { method: "PATCH", body: fd });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!item || !confirm("¿Eliminar este contenido? Los requisitos que lo usan quedarán sin guía.")) return;
    await api(`/api/contenidos/${item.id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <Modal title={item ? "Editar contenido" : "Nuevo contenido"} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Código"><input className={inputCls} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="V16" /></Field>
          <Field label="Título" className="sm:col-span-2"><input required className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Tipo">
            <select className={inputCls} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Item["type"] })}>
              {Object.entries(CONTENT_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Descripción"><textarea className={inputCls} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Link (YouTube, Vimeo u otro)" hint="Recomendado para videos. Si además subes un archivo, se usa el link."><input className={inputCls} value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://" /></Field>
        <Field label="O sube un archivo" hint="PDF, imagen, Word, Excel o MP4 de hasta 50 MB">
          <input type="file" className="text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="Capacitación para" hint="Si marcas perfiles, el contenido aparece en Capacitación para ese equipo y no queda disponible para los clientes.">
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
            {STAFF_ROLES.map((r) => (
              <label key={r} className="flex items-center gap-1.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  className="accent-slate-700"
                  checked={f.trainingRoles.includes(r)}
                  onChange={(e) => setF({ ...f, trainingRoles: e.target.checked ? [...f.trainingRoles, r] : f.trainingRoles.filter((x) => x !== r) })}
                />
                {ROLE_LABELS[r]}
              </label>
            ))}
          </div>
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="accent-slate-700" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
          Activo (visible para los clientes)
        </label>
        {item && item.versions.length > 0 && (
          <div className="text-xs text-slate-500">
            <p className="font-medium text-slate-600 mb-1">Versiones anteriores</p>
            <ul className="space-y-0.5">
              {item.versions.map((v) => (
                <li key={v.id}>
                  v{v.version} · {new Date(v.changedAt).toLocaleDateString("es-CL")} {v.changedByName ? `· ${v.changedByName}` : ""} ·{" "}
                  {(v.url || v.fileUrl) && <a className="underline" href={(v.url || v.fileUrl)!} target="_blank" rel="noopener noreferrer">{v.fileName ?? v.url}</a>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-between gap-2 pt-1">
          {item ? <Btn variant="danger" onClick={remove}>Eliminar</Btn> : <span />}
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
            <Btn type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</Btn>
          </div>
        </div>
      </form>
    </Modal>
  );
}
