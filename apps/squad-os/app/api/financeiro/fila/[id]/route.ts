import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { acoesDisponiveis, bloqueioTarefa } from "@/lib/fila";
import { detalhe } from "@/lib/fila-data";

// Detalhe da tarefa: dados, trilha e as ações que valem agora (com o motivo de bloqueio, se houver).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const d = await detalhe(id);
  if (!d || d.tarefa.area !== "financeiro") return NextResponse.json({ error: "tarefa não encontrada" }, { status: 404 });
  return NextResponse.json({
    ...d,
    acoes: acoesDisponiveis(d.tarefa.status),
    bloqueio: bloqueioTarefa(d.tarefa.area, acesso.usuario.role),
  });
}
