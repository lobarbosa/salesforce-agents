import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { desfazerRegistroContrato } from "@/lib/faturamento-data";

// Desfaz o registro do contrato assinado (as parcelas ficam como histórico) e reabre a tarefa. Corpo: { motivo }.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const r = await desfazerRegistroContrato(id, String(body.motivo ?? ""), { role: acesso.usuario.role, email: acesso.usuario.email });
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: r.status });
  return NextResponse.json({ ok: true });
}
