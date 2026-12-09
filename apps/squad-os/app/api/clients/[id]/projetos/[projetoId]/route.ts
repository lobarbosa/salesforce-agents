import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUsuario } from "@/lib/current-user";
import { canManageClientData } from "@/lib/auth";
import { ContratoInvalidoError, montarDadosDoProjeto } from "@/lib/contrato";

type Params = { params: Promise<{ id: string; projetoId: string }> };

// PUT parcial (campo ausente mantém o guardado) e DELETE de um projeto avulso.
// Apagar o projeto não apaga demanda: a ligação vira nula (onDelete: SetNull)
// e as demandas voltam a contar no contrato principal.
async function carregar({ params }: Params) {
  const usuario = await getCurrentUsuario();
  if (!usuario || !canManageClientData(usuario.role)) {
    return { erro: NextResponse.json({ error: "sem permissão" }, { status: 403 }) };
  }
  const { id, projetoId } = await params;
  const projeto = await prisma.projeto.findFirst({ where: { id: projetoId, clientId: id } });
  if (!projeto) return { erro: NextResponse.json({ error: "projeto não encontrado" }, { status: 404 }) };
  return { projeto };
}

export async function PUT(request: NextRequest, ctx: Params) {
  const { erro, projeto } = await carregar(ctx);
  if (erro) return erro;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "corpo inválido" }, { status: 400 });

  let dados;
  try {
    dados = montarDadosDoProjeto(body as Record<string, unknown>, projeto);
  } catch (err) {
    if (err instanceof ContratoInvalidoError) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
  const atualizado = await prisma.projeto.update({ where: { id: projeto.id }, data: dados });
  return NextResponse.json(atualizado);
}

export async function DELETE(_request: NextRequest, ctx: Params) {
  const { erro, projeto } = await carregar(ctx);
  if (erro) return erro;
  await prisma.projeto.delete({ where: { id: projeto.id } });
  return new NextResponse(null, { status: 204 });
}
