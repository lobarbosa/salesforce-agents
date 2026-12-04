import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { agirNaConta } from "@/lib/contas-data";
import { lerEncargo, type Acao } from "@/lib/contas";

const ACOES: Acao[] = ["aprovar", "recusar", "pagar", "cancelar"];

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const acao = String(body.acao ?? "") as Acao;
  if (!ACOES.includes(acao)) return NextResponse.json({ error: "ação inválida" }, { status: 400 });
  const comentario = String(body.comentario ?? "").trim().slice(0, 500);

  // Juros, multa e desconto (só valem em "pagar"): vazio = 0, negativo ou ilegível = erro.
  const juros = lerEncargo(String(body.juros ?? "").slice(0, 30));
  const multa = lerEncargo(String(body.multa ?? "").slice(0, 30));
  const desconto = lerEncargo(String(body.desconto ?? "").slice(0, 30));
  if (juros === null || multa === null || desconto === null) {
    return NextResponse.json({ error: "juros, multa e desconto: use 1.234,56 (ou deixe em branco)" }, { status: 400 });
  }

  const r = await agirNaConta(id, acao, { role: acesso.usuario.role, email: acesso.usuario.email }, comentario, {
    juros,
    multa,
    desconto,
  });
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: r.status });
  return NextResponse.json(r.conta);
}
