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

interface Detalhe {
  tarefa: TarefaVista;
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
