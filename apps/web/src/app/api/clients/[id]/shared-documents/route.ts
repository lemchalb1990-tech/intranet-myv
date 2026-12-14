import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessClient, requireStaff } from "@/lib/authz";
import { saveFile } from "@/lib/storage";
import { SHARED_DOC_CATEGORIES } from "@/lib/catalogs";

type Ctx = { params: Promise<{ id: string }> };
const MAX_SIZE = 15 * 1024 * 1024;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

/** MYV comparte un documento con el cliente (promesa, oferta u otro). Aparece en su portal. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const guard = await requireStaff("documents.request");
  if (!guard.ok) return guard.response;
  const { id } = await params;
  if (!(await canAccessClient(guard.ctx, id))) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }
  const fd = await req.formData();
  const file = fd.get("file") as File | null;
  const category = String(fd.get("category") ?? "OTRO");
  const projectId = fd.get("projectId") ? String(fd.get("projectId")) : null;
  const title =
    String(fd.get("title") ?? "").trim() ||
    SHARED_DOC_CATEGORIES[category as keyof typeof SHARED_DOC_CATEGORIES] ||
    "Documento";

  if (!file || file.size === 0) return NextResponse.json({ error: "Adjunta el archivo" }, { status: 400 });
  if (!ALLOWED.includes(file.type)) return NextResponse.json({ error: "Solo PDF o imágenes" }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "El archivo supera 15 MB" }, { status: 400 });
  if (!(category in SHARED_DOC_CATEGORIES)) return NextResponse.json({ error: "Categoría inválida" }, { status: 400 });
  if (projectId) {
    const u = await prisma.unidad.findUnique({ where: { id: projectId }, select: { clientId: true } });
    if (!u || u.clientId !== id) return NextResponse.json({ error: "Unidad inválida" }, { status: 400 });
  }

  const saved = await saveFile(Buffer.from(await file.arrayBuffer()), file.name);
  const doc = await prisma.document.create({
    data: {
      title: title.slice(0, 300),
      clientId: id,
      projectId,
      kind: "SHARED",
      category,
      requestedById: guard.ctx.session.userId,
      fileName: saved.fileName,
      fileUrl: saved.fileUrl,
      fileType: file.type,
      fileSize: saved.fileSize,
      status: "APPROVED",
      uploadedAt: new Date(),
    },
  });
  return NextResponse.json(doc, { status: 201 });
}
