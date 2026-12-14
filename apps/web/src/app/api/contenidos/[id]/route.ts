import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireStaff } from "@/lib/authz";
import { contentData } from "@/lib/content-input";
import { saveFile } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

const MAX_SIZE = 50 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp", "video/mp4",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];

/**
 * Edita un contenido. Si cambia el link o se sube un archivo (multipart con "file"),
 * se guarda la versión anterior y sube el número de versión: todos los lugares donde
 * aparece el contenido muestran la nueva.
 */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("content.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  const current = await prisma.contentItem.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "Contenido no encontrado" }, { status: 404 });
  const me = await prisma.user.findUnique({ where: { id: guard.ctx.session.userId }, select: { name: true } });

  let body: Record<string, unknown> = {};
  let file: { fileUrl: string; fileName: string } | null = null;
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const fd = await req.formData();
    const f = fd.get("file") as File | null;
    if (f && f.size > 0) {
      if (!ALLOWED.includes(f.type)) return NextResponse.json({ error: "Tipo de archivo no permitido" }, { status: 400 });
      if (f.size > MAX_SIZE) return NextResponse.json({ error: "El archivo supera 50 MB; usa un link de YouTube o Vimeo" }, { status: 400 });
      // Los archivos de capacitación van a una carpeta que los clientes no pueden abrir.
      const training = String(fd.get("trainingRoles") ?? current.trainingRoles.join(",")).trim() !== "";
      const saved = await saveFile(Buffer.from(await f.arrayBuffer()), f.name, training ? "capacitacion" : "content");
      file = { fileUrl: saved.fileUrl, fileName: saved.fileName };
    }
    for (const [k, v] of fd.entries()) if (k !== "file") body[k] = v === "false" ? false : v === "true" ? true : v;
  } else {
    body = await req.json();
  }

  const data = contentData(body);
  const newSource = file !== null || ("url" in data && (data.url ?? null) !== current.url);
  const hadSource = !!(current.url || current.fileUrl);

  const updated = await prisma.$transaction(async (tx) => {
    if (newSource && hadSource) {
      await tx.contentVersion.create({
        data: {
          contentId: id,
          version: current.version,
          url: current.url,
          fileUrl: current.fileUrl,
          fileName: current.fileName,
          changedByName: current.updatedByName,
        },
      });
    }
    return tx.contentItem.update({
      where: { id },
      data: {
        ...data,
        ...(file ? { fileUrl: file.fileUrl, fileName: file.fileName, url: data.url ?? null } : {}),
        ...(newSource && hadSource ? { version: current.version + 1 } : {}),
        updatedByName: me?.name,
      },
    });
  });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("content.manage");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  await prisma.contentItem.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
