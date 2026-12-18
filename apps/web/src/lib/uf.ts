/** UF del día desde mindicador.cl (caché de 1 hora). Si falla, devuelve null y se ingresa a mano. */
export async function ufDelDia(): Promise<{ valor: number; fecha: string } | null> {
  try {
    const res = await fetch("https://mindicador.cl/api/uf", { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const j = (await res.json()) as { serie?: { fecha: string; valor: number }[] };
    const s = j.serie?.[0];
    return s && Number.isFinite(s.valor) ? { valor: s.valor, fecha: s.fecha } : null;
  } catch {
    return null;
  }
}
