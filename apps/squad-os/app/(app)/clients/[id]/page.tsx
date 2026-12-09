import { notFound } from "next/navigation";
import { getClientById, getDemandasByClient, demandasPorEntregavel, demandasDoProgresso, projetosDoCliente, horasPorMes, fatorDeCalibracao, listarEquipe } from "@/lib/data";
import { estimativaCalibrada, sugestaoParaConsultor } from "@/lib/estimativa";
import { getCurrentUsuario } from "@/lib/current-user";
import { ClientDetail } from "@/components/ClientDetail";
import { canAccessClient } from "@/lib/auth";
import { bloqueiosDeExclusao, enxergaCliente } from "@/lib/encerramento";
import { historicoDoCliente } from "@/lib/encerramento-server";
import { clienteParaCliente, demandaParaCliente, semCustoAgente } from "@/lib/visao-cliente";

export default async function ClientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; demand?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const usuario = await getCurrentUsuario();
  // proxy.ts já bloqueia role=cliente fora do próprio cliente e o financeiro
  // fora de clientes — a página confere de novo, pela mesma regra das APIs,
  // em vez de confiar só na navegação.
  if (!usuario || !canAccessClient(usuario.role, usuario.clientId, id)) notFound();

  const client = await getClientById(id);
  if (!client) notFound();
  // Encerrado: só o admin abre (histórico, reativar, excluir).
  if (!enxergaCliente(usuario.role, client)) notFound();

  const [brutas, horas, porEntregavel, doProgresso, projetos, calibracao, historico, equipe] = await Promise.all([
    getDemandasByClient(id),
    horasPorMes(id),
    demandasPorEntregavel(id),
    demandasDoProgresso(id),
    projetosDoCliente(id),
    fatorDeCalibracao(id),
    // Só o admin de um cliente encerrado vê o botão de excluir — e o porquê
    // de ele estar bloqueado.
    client.encerradoEm && usuario.role === "admin" ? historicoDoCliente(id) : Promise.resolve(null),
    // Lista de quem pode ser dono: nome e e-mail do time, nunca para o cliente.
    usuario.role === "cliente" ? Promise.resolve([]) : listarEquipe(),
  ]);
  const demandas = brutas.map((d) => ({
    ...d,
    estimativaCalibrada: estimativaCalibrada(d, calibracao),
    sugestaoConsultorHoras: sugestaoParaConsultor(d, calibracao),
  }));

  // Tudo o que vai como prop pro ClientDetail (Client Component) chega ao
  // navegador. Pro cliente, o recorte é feito aqui — ver lib/visao-cliente.ts.
  const ehCliente = usuario.role === "cliente";

  return (
    <ClientDetail
      client={ehCliente ? clienteParaCliente(client) : client}
      demandas={
        ehCliente
          ? demandas.map(demandaParaCliente)
          : usuario.role === "admin"
            ? demandas
            : demandas.map(semCustoAgente)
      }
      usuario={usuario}
      horas={horas}
      demandasPorEntregavel={porEntregavel}
      demandasDoProgresso={doProgresso}
      projetos={projetos}
      initialTab={sp.tab as "conhecimento" | "contrato" | "conexao" | "demandas" | undefined}
      openDemandId={sp.demand}
      bloqueiosExclusao={historico ? bloqueiosDeExclusao(historico) : []}
      equipe={equipe}
    />
  );
}
