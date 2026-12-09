import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUsuario } from "@/lib/current-user";
import { canManageClientData } from "@/lib/auth";
import { ContratoInvalidoError, montarDadosDoProjeto } from "@/lib/contrato";

// Cria um projeto avulso do cliente (model Projeto): vendido à parte do
// contrato principal, com nome, escopo, datas e horas próprios. Só
// admin/consultor, como o contrato: é dado comercial.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await getCurrentUsuario();
  if (!usuario || !canManageClientData(usuario.role)) {
    return NextResponse.json({ error: "sem permissão" }, { status: 403 });
  }
  const { id } = await params;
  const client = await prisma.client.findUnique({ where: { id }, select: { id: true } });
  if (!client) return NextResponse.json({ error: "cliente não encontrado" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "corpo inválido" }, { status: 400 });

  let dados;
  try {
    dados = montarDadosDoProjeto(body as Record<string, unknown>, null);
  } catch (err) {
    if (err instanceof ContratoInvalidoError) return NextResponse.json({ error: err.message }, { status: 400 });
    throw err;
  }
  const projeto = await prisma.projeto.create({ data: { clientId: id, ...dados } });
  return NextResponse.json(projeto, { status: 201 });
}
