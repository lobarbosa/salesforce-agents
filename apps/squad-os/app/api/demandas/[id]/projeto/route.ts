import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUsuario } from "@/lib/current-user";
import { canManageClientData } from "@/lib/auth";

// Liga a demanda a um projeto avulso do mesmo cliente, ou desliga (projetoId
// nulo). Só admin/consultor. Projeto encerrado não recebe demanda nova.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await getCurrentUsuario();
  if (!usuario || !canManageClientData(usuario.role)) {
    return NextResponse.json({ error: "sem permissão" }, { status: 403 });
  }
  const { id } = await params;
  const demanda = await prisma.demanda.findUnique({ where: { id }, select: { id: true, clientId: true } });
  if (!demanda) return NextResponse.json({ error: "demanda não encontrada" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { projetoId?: unknown } | null;
  if (!body || !("projetoId" in body)) return NextResponse.json({ error: "informe projetoId" }, { status: 400 });

  let projetoId: string | null = null;
  if (body.projetoId) {
    const projeto = await prisma.projeto.findFirst({
      where: { id: String(body.projetoId), clientId: demanda.clientId },
      select: { id: true, encerradoEm: true },
    });
    if (!projeto) return NextResponse.json({ error: "projeto não encontrado neste cliente" }, { status: 404 });
    if (projeto.encerradoEm) return NextResponse.json({ error: "projeto encerrado" }, { status: 409 });
    projetoId = projeto.id;
  }
  await prisma.demanda.update({ where: { id }, data: { projetoId } });
  return NextResponse.json({ projetoId });
}
