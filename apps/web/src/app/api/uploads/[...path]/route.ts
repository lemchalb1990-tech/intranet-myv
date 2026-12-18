import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getStaffContext } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { getFilePath } from "@/lib/storage";
import fs from "fs";
import path from "path";

const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");

// Carpetas visibles para cualquier usuario con sesión (logos, imágenes de correos, biblioteca).
const SHARED_FOLDERS = new Set(["logos", "template-images", "template-docs", "content"]);

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: pathSegments } = await params;
  const relative = pathSegments.join("/");
  const filePath = path.resolve(getFilePath(relative));

  // Evita salir de la carpeta de archivos (../).
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  // Logos e imágenes de correo se muestran sin sesión (login y correos).
  const folder = pathSegments[0];
  const isPublicAsset = folder === "logos" || folder === "template-images" || folder === "template-docs";

  if (!isPublicAsset) {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    // Un cliente solo descarga sus propios documentos.
    if (session.role === "CLIENT" && !SHARED_FOLDERS.has(folder)) {
      const owns = await prisma.document.findFirst({
        where: { fileUrl: `/api/uploads/${relative}`, client: { userId: session.userId } },
        select: { id: true },
      });
      if (!owns) return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
    } else if (session.role !== "CLIENT" && !SHARED_FOLDERS.has(folder) && folder !== "capacitacion") {
      // Documentos de clientes: un asesor solo descarga los de sus clientes asignados.
      const ctx = await getStaffContext();
      if (!ctx) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
      if (!ctx.can("clients.view_all")) {
        const fileUrl = `/api/uploads/${relative}`;
        const doc = await prisma.document.findFirst({ where: { fileUrl }, select: { client: { select: { executiveId: true } } } });
        if (doc && doc.client.executiveId !== ctx.session.userId) {
          return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
        }
      }
    }
  }

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
  }

  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();

  const contentTypes: Record<string, string> = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".mp4": "video/mp4",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };

  const contentType = contentTypes[ext] ?? "application/octet-stream";

  return new NextResponse(buffer, {
    headers: { "Content-Type": contentType, "X-Content-Type-Options": "nosniff" },
  });
}
