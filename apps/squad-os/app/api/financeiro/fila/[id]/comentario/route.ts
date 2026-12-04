import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { comentarTarefa } from "@/lib/fila-data";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await comentarTarefa(id, { role: acesso.usuario.role, email: acesso.usuario.email }, String(body.comentario ?? ""));
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: r.status });
  return NextResponse.json({ ok: true });
}
