import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { acoesDisponiveis, bloqueioTarefa } from "@/lib/fila";
import { detalhe } from "@/lib/fila-data";
import { parcelasDaTarefa, tomadoresConhecidos } from "@/lib/faturamento-data";
import { sugerirParcelas, sugerirTomador } from "@/lib/faturamento";
import { chaveDia } from "@/lib/horas";

// Detalhe da tarefa: dados, trilha e as ações que valem agora (com o motivo de bloqueio, se houver).
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const d = await detalhe(id);
  if (!d || d.tarefa.area !== "financeiro") return NextResponse.json({ error: "tarefa não encontrada" }, { status: 404 });
  // Tarefa de contrato: parcelas já registradas e o ponto de partida do formulário (condição do Salesforce).
  let contrato = null;
  if (d.tarefa.tipo === "contrato") {
    const hoje = chaveDia(new Date());
    const venda = Number(d.tarefa.campos.valor);
    const tomadores = await tomadoresConhecidos();
    contrato = {
      parcelas: await parcelasDaTarefa(id),
      valorVenda: venda > 0 ? venda : null,
      tomadores,
      tomadorSugerido: sugerirTomador(String(d.tarefa.campos.cliente ?? ""), tomadores),
      sugestao: sugerirParcelas(String(d.tarefa.campos.condicao_de_parcelamento ?? ""), venda, hoje),
      hoje,
    };
  }
  return NextResponse.json({
    ...d,
    contrato,
    acoes: acoesDisponiveis(d.tarefa.status),
    bloqueio: bloqueioTarefa(d.tarefa.area, acesso.usuario.role),
  });
}
