"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/Modal";
import {
  camposLegiveis,
  ROTULO_ACAO_TAREFA,
  ROTULO_PRIORIDADE,
  ROTULO_STATUS_TAREFA,
  ROTULO_TIPO,
  type AcaoTarefa,
} from "@/lib/fila";
import type { EventoTarefa, TarefaVista } from "@/lib/fila-data";
import type { ParcelaVista } from "@/lib/faturamento-data";
import type { ParcelaEntrada } from "@/lib/faturamento";
import { formatarReais, lerReais } from "@/lib/contas";

// Fila de tarefas: lista e detalhe (dados que o agente anexou, trilha, ações e comentário).
// Mesmas regras de UX de contas a pagar/receber: situação por texto, erro perto do botão.

function dataBr(dia: string) {
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
}

function quando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

const ROTULO_EVENTO: Record<string, string> = {
  aberta: "reabriu",
  em_andamento: "começou",
  concluida: "concluiu",
  cancelada: "cancelou",
  comentario: "comentou",
  criada: "criou a tarefa",
};

interface DadosContrato {
  parcelas: ParcelaVista[];
  valorVenda: number | null;
  tomadores: string[];
  tomadorSugerido: string;
  sugestao: ParcelaEntrada[];
  hoje: string;
}

interface Detalhe {
  tarefa: TarefaVista;
  contrato: DadosContrato | null;
  eventos: EventoTarefa[];
  acoes: AcaoTarefa[];
  bloqueio: string | null;
}

export function FilaTarefas({ tarefas, todas, tarefaInicial }: { tarefas: TarefaVista[]; todas: TarefaVista[]; tarefaInicial?: string }) {
  const router = useRouter();
  const [aberta, setAberta] = useState<string | null>(tarefaInicial ?? null);

  return (
    <>
      {tarefas.length ? (
        <div className="tabela-wrap">
          <table className="tabela tabela-cartoes">
            <caption className="sr-only">Tarefas da fila do Financeiro</caption>
            <thead>
              <tr>
                <th scope="col">Tarefa</th>
                <th scope="col">Tipo</th>
                <th scope="col">Criada em</th>
                <th scope="col">Responsável</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {tarefas.map((t) => (
                <tr key={t.id}>
                  <th scope="row">
                    <button type="button" className="link-linha" onClick={() => setAberta(t.id)}>
                      {t.titulo}
                    </button>
                    {t.prioridade !== "normal" && <span className="sub">prioridade {ROTULO_PRIORIDADE[t.prioridade] ?? t.prioridade}</span>}
                  </th>
                  <td data-rotulo="Tipo">{ROTULO_TIPO[t.tipo] ?? t.tipo}</td>
                  <td className="data" data-rotulo="Criada em">{dataBr(t.criadoEm.slice(0, 10))}</td>
                  <td data-rotulo="Responsável">{t.responsavelEmail ?? <span className="sub">—</span>}</td>
                  <td data-rotulo="Situação">
                    <span className={`badge-status fq-${t.status}`}>{ROTULO_STATUS_TAREFA[t.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overview-empty ok">Nenhuma tarefa neste filtro.</div>
      )}
      {aberta && todas.some((t) => t.id === aberta) && (
        <DetalheTarefa id={aberta} onClose={() => setAberta(null)} onMudou={() => router.refresh()} />
      )}
    </>
  );
}

function DetalheTarefa({ id, onClose, onMudou }: { id: string; onClose: () => void; onMudou: () => void }) {
  const [d, setD] = useState<Detalhe | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [comentario, setComentario] = useState("");
  const [agindo, setAgindo] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/financeiro/fila/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => vivo && setD(j))
      .catch(() => vivo && setErro("Não foi possível abrir esta tarefa."));
    return () => {
      vivo = false;
    };
  }, [id]);

  async function recarregar() {
    const r = await fetch(`/api/financeiro/fila/${id}`);
    if (r.ok) setD(await r.json());
    onMudou();
  }

  async function enviar(url: string, corpo: Record<string, unknown>, feito: string) {
    setAgindo(true);
    setErro("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
    setAgindo(false);
    if (!res || !res.ok) {
      const j = res ? await res.json().catch(() => ({})) : {};
      setErro(j.error ?? "Não foi possível concluir — tente de novo.");
      return;
    }
    setComentario("");
    setAviso(feito);
    await recarregar();
  }

  const t = d?.tarefa;
  return (
    <Modal title={t ? t.titulo : "Tarefa"} onClose={onClose} wide>
      {!d && !erro && <p className="save-note">Carregando…</p>}
      {erro && (
        <p className="form-erro" role="alert">
          {erro}
        </p>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {aviso}
      </p>
      {t && d && (
        <div className="detalhe-conta">
          <dl className="dados-conta">
            <div>
              <dt>Situação</dt>
              <dd>
                <span className={`badge-status fq-${t.status}`}>{ROTULO_STATUS_TAREFA[t.status]}</span>
              </dd>
            </div>
            <div>
              <dt>Tipo</dt>
              <dd>{ROTULO_TIPO[t.tipo] ?? t.tipo}</dd>
            </div>
            <div>
              <dt>Responsável</dt>
              <dd>{t.responsavelEmail ?? "—"}</dd>
            </div>
            <div>
              <dt>Criada</dt>
              <dd>
                {quando(t.criadoEm)}
                {t.criadoPor && <span className="sub"> por {t.criadoPor.replace(/^agente:/, "agente ")}</span>}
              </dd>
            </div>
            {camposLegiveis(t.campos).map((c) => (
              <div key={c.chave}>
                <dt>{c.chave}</dt>
                <dd>{c.valor}</dd>
              </div>
            ))}
          </dl>
          {t.descricao && <p className="descricao-tarefa">{t.descricao}</p>}

          {d.bloqueio ? (
            <p className="sub">{d.bloqueio}</p>
          ) : (
            <>
              <div className="acoes-conta">
                {d.acoes.map((a) => (
                  <div key={a} className="acao">
                    <button
                      type="button"
                      className={a === "concluir" || a === "iniciar" ? "btn-primary" : "btn-ghost"}
                      disabled={agindo}
                      onClick={() => enviar(`/api/financeiro/fila/${id}/acao`, { acao: a, comentario }, `Feito: ${ROTULO_ACAO_TAREFA[a].toLowerCase()}.`)}
                    >
                      {ROTULO_ACAO_TAREFA[a]}
                    </button>
                  </div>
                ))}
              </div>
              <label>
                Comentário (opcional)
                <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} rows={2} maxLength={500} />
              </label>
              <div className="form-acoes">
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={agindo || !comentario.trim()}
                  onClick={() => enviar(`/api/financeiro/fila/${id}/comentario`, { comentario }, "Comentário registrado.")}
                >
                  Só comentar
                </button>
              </div>
            </>
          )}

          {t.tipo === "contrato" && d.contrato && !d.bloqueio && (
            <ContratoAssinado
              key={`${d.contrato.parcelas.length}-${t.status}`}
              id={id}
              status={t.status}
              contrato={d.contrato}
              onMudou={async () => {
                setAviso("Contrato atualizado.");
                await recarregar();
              }}
            />
          )}

          <h3 className="h-trilha">Histórico</h3>
          <ol className="trilha">
            {d.eventos.length ? (
              d.eventos.map((e, i) => (
                <li key={i}>
                  <span className="sub">{quando(e.em)}</span> {e.por.replace(/^agente:/, "agente ")} {ROTULO_EVENTO[e.acao] ?? e.acao}
                  {e.comentario && <span className="comentario">“{e.comentario}”</span>}
                </li>
              ))
            ) : (
              <li className="sub">Sem movimentação ainda.</li>
            )}
          </ol>
        </div>
      )}
    </Modal>
  );
}

function valorCampo(v: number) {
  return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Contrato assinado: o financeiro registra a data de assinatura e as parcelas COM OS VENCIMENTOS DO CONTRATO. Só
 * contrato assinado entra no faturamento previsto do fluxo de caixa (CEO, 08/12/2026); as parcelas sugeridas vêm da
 * condição de parcelamento do Salesforce e são só um ponto de partida para conferir com o contrato.
 */
function ContratoAssinado({
  id,
  status,
  contrato,
  onMudou,
}: {
  id: string;
  status: TarefaVista["status"];
  contrato: DadosContrato;
  onMudou: () => Promise<void>;
}) {
  const [aberto, setAberto] = useState(false);
  const [assinadoEm, setAssinadoEm] = useState(contrato.hoje);
  const [tomador, setTomador] = useState(contrato.tomadorSugerido);
  const [linhas, setLinhas] = useState(
    contrato.sugestao.length
      ? contrato.sugestao.map((p) => ({ valor: valorCampo(p.valor), vencimento: p.vencimento }))
      : [{ valor: contrato.valorVenda ? valorCampo(contrato.valorVenda) : "", vencimento: "" }]
  );
  const [diferenca, setDiferenca] = useState(false);
  const [desfazendo, setDesfazendo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [agindo, setAgindo] = useState(false);
  const [erro, setErro] = useState("");

  const soma = linhas.reduce((s, l) => s + (lerReais(l.valor) ?? 0), 0);
  const difere = contrato.valorVenda !== null && Math.abs(soma - contrato.valorVenda) > 0.05;

  async function enviar(url: string, corpo: Record<string, unknown>) {
    setAgindo(true);
    setErro("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).catch(() => null);
    setAgindo(false);
    if (!res || !res.ok) {
      const j = res ? await res.json().catch(() => ({})) : {};
      setErro(j.error ?? "Não foi possível concluir — tente de novo.");
      return;
    }
    await onMudou();
  }

  if (contrato.parcelas.length) {
    return (
      <section className="contrato-assinado" aria-label="Contrato assinado">
        <h3 className="h-trilha">Contrato assinado — faturamento previsto</h3>
        <p className="sub">
          Assinado em {dataBr(contrato.parcelas[0].assinadoEm)} · cliente na nota: {contrato.parcelas[0].tomador}. As parcelas abaixo entram no fluxo de
          caixa até a nota fiscal sair.
        </p>
        <table className="tabela">
          <caption className="sr-only">Parcelas do contrato</caption>
          <thead>
            <tr>
              <th scope="col">Parcela</th>
              <th scope="col" className="num">Valor</th>
              <th scope="col">Vencimento</th>
            </tr>
          </thead>
          <tbody>
            {contrato.parcelas.map((p) => (
              <tr key={p.id}>
                <td>{p.numero}/{p.total}</td>
                <td className="num">{formatarReais(p.valor)}</td>
                <td>{dataBr(p.vencimento)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!desfazendo ? (
          <div className="form-acoes">
            <button type="button" className="btn-ghost" onClick={() => setDesfazendo(true)}>
              Desfazer registro
            </button>
          </div>
        ) : (
          <div className="confirmar" role="group" aria-label="Desfazer o registro do contrato">
            <label>
              Motivo *
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={300} />
            </label>
            {erro && (
              <p className="form-erro" role="alert">
                {erro}
              </p>
            )}
            <div className="form-acoes">
              <button type="button" className="btn-ghost" onClick={() => setDesfazendo(false)}>
                Voltar
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={agindo || !motivo.trim()}
                onClick={() => enviar(`/api/financeiro/fila/${id}/contrato/desfazer`, { motivo })}
              >
                {agindo ? "Desfazendo…" : "Desfazer e reabrir a tarefa"}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  if (status !== "aberta" && status !== "em_andamento") return null;

  return (
    <section className="contrato-assinado" aria-label="Registrar contrato assinado">
      {!aberto ? (
        <div className="form-acoes">
          <button type="button" className="btn-primary" onClick={() => setAberto(true)}>
            Registrar contrato assinado
          </button>
          <span className="sub">Só contrato assinado entra no faturamento previsto, com os vencimentos do contrato.</span>
        </div>
      ) : (
        <div className="confirmar" role="group" aria-label="Contrato assinado">
          <h3 className="h-trilha">Contrato assinado</h3>
          <label>
            Data da assinatura
            <input type="date" value={assinadoEm} max={contrato.hoje} onChange={(e) => setAssinadoEm(e.target.value)} />
          </label>
          <label>
            Cliente como aparece na nota fiscal (razão social)
            <input list={`tomadores-${id}`} value={tomador} onChange={(e) => setTomador(e.target.value)} maxLength={120} />
            <datalist id={`tomadores-${id}`}>
              {contrato.tomadores.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
          <fieldset className="encargos">
            <legend>Parcelas do contrato (valor e vencimento)</legend>
            {contrato.sugestao.length > 0 && <p className="sub">Sugestão pela condição do Salesforce: confira com o contrato.</p>}
            {linhas.map((l, i) => (
              <div key={i} className="linha-parcela">
                <label>
                  Parcela {i + 1} (R$)
                  <input
                    inputMode="decimal"
                    value={l.valor}
                    onChange={(e) => setLinhas(linhas.map((x, k) => (k === i ? { ...x, valor: e.target.value } : x)))}
                  />
                </label>
                <label>
                  Vencimento
                  <input
                    type="date"
                    value={l.vencimento}
                    onChange={(e) => setLinhas(linhas.map((x, k) => (k === i ? { ...x, vencimento: e.target.value } : x)))}
                  />
                </label>
                {linhas.length > 1 && (
                  <button type="button" className="btn-ghost" onClick={() => setLinhas(linhas.filter((_, k) => k !== i))}>
                    Remover
                  </button>
                )}
              </div>
            ))}
            <button type="button" className="btn-ghost" onClick={() => setLinhas([...linhas, { valor: "", vencimento: "" }])}>
              Adicionar parcela
            </button>
            <p className="sub" aria-live="polite">
              Soma: <strong className="num">{formatarReais(soma)}</strong>
              {contrato.valorVenda !== null && ` · valor da venda ${formatarReais(contrato.valorVenda)}`}
            </p>
            {difere && (
              <label className="check">
                <input type="checkbox" checked={diferenca} onChange={(e) => setDiferenca(e.target.checked)} /> Confirmo: o contrato tem este valor, diferente do da venda
              </label>
            )}
          </fieldset>
          {erro && (
            <p className="form-erro" role="alert">
              {erro}
            </p>
          )}
          <div className="form-acoes">
            <button type="button" className="btn-ghost" onClick={() => setAberto(false)}>
              Voltar
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={agindo}
              onClick={() => enviar(`/api/financeiro/fila/${id}/contrato`, { assinadoEm, tomador, parcelas: linhas, confirmarDiferenca: diferenca })}
            >
              {agindo ? "Registrando…" : "Registrar e concluir a tarefa"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
