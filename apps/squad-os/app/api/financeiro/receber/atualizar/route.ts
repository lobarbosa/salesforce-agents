import { NextResponse } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { estadoAtual, pedirAtualizacao } from "@/lib/atualizar-data";

// "Atualizar agora" das notas: a conciliação contábil roda na VM; aqui só se
// pede e se acompanha. GET = estado do último pedido; POST = pede (ou devolve o
// pedido que já está em aberto).
export async function GET() {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  return NextResponse.json(await estadoAtual());
}

export async function POST() {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const r = await pedirAtualizacao(acesso.usuario.email);
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: r.status });
  return NextResponse.json(r.estado);
}
