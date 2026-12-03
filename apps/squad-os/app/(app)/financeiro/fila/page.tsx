import Link from "next/link";
import { usuarioDaArea } from "@/lib/area";
import { formatarReais } from "@/lib/contas";
import { ABERTAS, ROTULO_TIPO, type StatusTarefa } from "@/lib/fila";
import { listarTarefas } from "@/lib/fila-data";
import { FilaTarefas } from "@/components/FilaTarefas";

// Fila do Financeiro: o que os agentes pedem para a equipe fazer (contrato a elaborar por venda fechada,
// revisão mensal de faturamento). Antes eram tasks no ClickUp; agora nascem aqui, com trilha.

const FILTROS = {
  abertas: { rotulo: "Em aberto", vale: (s: StatusTarefa) => ABERTAS.includes(s) },
  minhas: { rotulo: "Minhas", vale: (s: StatusTarefa) => ABERTAS.includes(s) },
  concluidas: { rotulo: "Concluídas", vale: (s: StatusTarefa) => s === "concluida" },
  todas: { rotulo: "Todas", vale: () => true },
} as const;
type Filtro = keyof typeof FILTROS;

export default async function FilaFinanceiroPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; tarefa?: string; tipo?: string }>;
}) {
  const usuario = await usuarioDaArea("financeiro");
  const { ver, tarefa, tipo } = await searchParams;
  const filtro: Filtro = ver && ver in FILTROS ? (ver as Filtro) : "abertas";
  const todas = await listarTarefas("financeiro");
  const tipos = [...new Set(todas.map((t) => t.tipo))].sort();
  const doTipo = tipo && tipos.includes(tipo) ? tipo : null;
  const meu = usuario.email.toLowerCase();
  const visiveis = todas.filter(
    (t) =>
      FILTROS[filtro].vale(t.status) &&
      (filtro !== "minhas" || t.responsavelEmail?.toLowerCase() === meu) &&
      (!doTipo || t.tipo === doTipo)
  );
  const abertas = todas.filter((t) => ABERTAS.includes(t.status));
  const mes = new Date().toISOString().slice(0, 7);
  const concluidasMes = todas.filter((t) => t.status === "concluida" && t.concluidoEm?.startsWith(mes));
  const link = (mudar: { ver?: string; tipo?: string | null }) => {
    const p = new URLSearchParams();
    p.set("ver", mudar.ver ?? filtro);
    const t = mudar.tipo === undefined ? doTipo : mudar.tipo;
    if (t) p.set("tipo", t);
    return `/financeiro/fila?${p}`;
  };
  const tarefaInicial = tarefa && todas.some((t) => t.id === tarefa) ? tarefa : undefined;
  const valorTotal = abertas.reduce((s, t) => s + (Number(t.campos.valor) || 0), 0);

  return (
    <>
      <div className="overview-header">
        <h1>Fila do Financeiro</h1>
        <p>O que os agentes pedem para a equipe fazer. Abra a tarefa para começar, concluir ou comentar.</p>
      </div>

      <div className="kpis">
        <Link href={link({ ver: "abertas", tipo: null })} className="kpi kpi-link">
          <span className="kpi-rotulo">Em aberto</span>
          <span className="kpi-valor num">{abertas.length}</span>
          <span className="kpi-nota num">{valorTotal ? `${formatarReais(valorTotal)} em contratos` : " "}</span>
        </Link>
        <Link href={link({ ver: "concluidas", tipo: null })} className="kpi kpi-link">
          <span className="kpi-rotulo">Concluídas no mês</span>
          <span className="kpi-valor num">{concluidasMes.length}</span>
          <span className="kpi-nota">{" "}</span>
        </Link>
      </div>

      <nav className="tabs" aria-label="Filtrar tarefas">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <Link key={f} href={link({ ver: f })} className={`tab-btn${f === filtro ? " active" : ""}`} aria-current={f === filtro ? "page" : undefined}>
            {FILTROS[f].rotulo}
          </Link>
        ))}
      </nav>
      {tipos.length > 1 && (
        <div className="chips" role="group" aria-label="Filtrar por tipo">
          <Link href={link({ tipo: null })} className={`chip${!doTipo ? " ativo" : ""}`} aria-current={!doTipo ? "true" : undefined}>
            Todos os tipos
          </Link>
          {tipos.map((t) => (
            <Link key={t} href={link({ tipo: t })} className={`chip${t === doTipo ? " ativo" : ""}`} aria-current={t === doTipo ? "true" : undefined}>
              {ROTULO_TIPO[t] ?? t}
            </Link>
          ))}
        </div>
      )}

      <FilaTarefas tarefas={visiveis} todas={todas} tarefaInicial={tarefaInicial} />
    </>
  );
}
