"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { progressoDoProjetoAvulso } from "@/lib/contrato";
import type { StatusDemanda } from "@/lib/generated/prisma/client";

// Projetos vendidos à parte do contrato principal (model Projeto). Cada um tem
// nome, escopo, datas, horas e as demandas ligadas a ele no card; o progresso
// sai das demandas, como no contrato. Puro cliente: recebe os dados prontos de
// lib/data.ts (projetosDoCliente) e chama as rotas /api/clients/[id]/projetos.

export interface ProjetoAvulso {
  id: string;
  nome: string;
  escopo: string;
  inicioEm: Date | string | null;
  fimPrevistoEm: Date | string | null;
  horasContratadas: number;
  encerradoEm: Date | string | null;
  horasGastas: number;
  demandas: { id: string; code: string; titulo: string; status: StatusDemanda }[];
}

const dia = (d: Date | string | null) =>
  d ? new Date(d).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : null;
const isoDia = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export function ProjetosAvulsos({
  clientId,
  projetos,
  canManage,
}: {
  clientId: string;
  projetos: ProjetoAvulso[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [novoNome, setNovoNome] = useState("");

  async function chamar(url: string, metodo: string, body?: unknown): Promise<boolean> {
    setSalvando(true);
    setErro("");
    try {
      const res = await fetch(url, {
        method: metodo,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        setErro((b as { error?: string }).error ?? `não consegui salvar (HTTP ${res.status})`);
        return false;
      }
      router.refresh();
      return true;
    } catch (err) {
      setErro(`sem conexão com o servidor (${err instanceof Error ? err.name : "falha"})`);
      return false;
    } finally {
      setSalvando(false);
    }
  }

  const salvar = (id: string, campo: string, valor: unknown) =>
    chamar(`/api/clients/${clientId}/projetos/${id}`, "PUT", { [campo]: valor });

  async function criar() {
    const nome = novoNome.trim();
    if (!nome) return;
    if (await chamar(`/api/clients/${clientId}/projetos`, "POST", { nome })) setNovoNome("");
  }

  if (projetos.length === 0 && !canManage) return null;

  return (
    <section className="painel-bloco" aria-labelledby="titulo-projetos-avulsos">
      <div className="bloco-head">
        <h3 id="titulo-projetos-avulsos">Outros projetos</h3>
        <span className="save-note">vendidos à parte do contrato principal; o progresso sai das demandas ligadas</span>
      </div>
      {erro && <p className="auth-note error" role="alert">{erro}</p>}

      {projetos.length === 0 && (
        <p className="painel-vazio">
          Nenhum projeto à parte. Cadastre aqui um projeto vendido fora do contrato principal e ligue as demandas
          dele no card de cada demanda.
        </p>
      )}

      {projetos.map((p) => {
        const prog = progressoDoProjetoAvulso(p.demandas);
        const id = `proj-${p.id}`;
        return (
          <article key={p.id} className="projeto-avulso" aria-labelledby={`${id}-nome`}>
            <div className="bloco-head">
              <h4 id={`${id}-nome`}>
                {p.nome}
                {p.encerradoEm && <span className="badge"> encerrado em {dia(p.encerradoEm)}</span>}
              </h4>
              <span className="save-note mono">
                {p.horasGastas}h gastas{p.horasContratadas > 0 ? ` de ${p.horasContratadas}h` : ""} ·{" "}
                {prog.demandasEntregues} de {prog.demandas} demandas entregues
              </span>
            </div>
            <div className="progresso-grande">
              <div
                className="progresso-trilho"
                role="progressbar"
                aria-valuenow={prog.pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${prog.pct} por cento do projeto ${p.nome} concluído`}
              >
                <div className="progresso-barra" style={{ width: `${prog.pct}%` }} />
              </div>
              <strong className="progresso-pct mono">{prog.pct}%</strong>
            </div>

            {canManage ? (
              <>
                <div className="campos-linha">
                  <div className="field grow">
                    <label htmlFor={`${id}-n`}>Nome do projeto</label>
                    <input id={`${id}-n`} type="text" defaultValue={p.nome}
                      onBlur={(e) => e.target.value.trim() && e.target.value !== p.nome && salvar(p.id, "nome", e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${id}-i`}>Início</label>
                    <input id={`${id}-i`} type="date" defaultValue={isoDia(p.inicioEm)}
                      onBlur={(e) => salvar(p.id, "inicioEm", e.target.value || null)} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${id}-f`}>Fim previsto</label>
                    <input id={`${id}-f`} type="date" defaultValue={isoDia(p.fimPrevistoEm)}
                      onBlur={(e) => salvar(p.id, "fimPrevistoEm", e.target.value || null)} />
                  </div>
                  <div className="field">
                    <label htmlFor={`${id}-h`}>Horas contratadas</label>
                    <input id={`${id}-h`} type="number" min={0} defaultValue={p.horasContratadas}
                      onBlur={(e) => salvar(p.id, "horasContratadas", Number(e.target.value))} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`${id}-e`}>Escopo contratado</label>
                  <textarea id={`${id}-e`} defaultValue={p.escopo}
                    placeholder="o que foi vendido, em poucas linhas"
                    onBlur={(e) => e.target.value !== p.escopo && salvar(p.id, "escopo", e.target.value)} />
                </div>
              </>
            ) : (
              <div className="brief-grid">
                <div className="brief-field somente-leitura">
                  <span className="brief-rotulo">Início</span>
                  <p className="brief-valor">{dia(p.inicioEm) ?? <span className="sub">não informado</span>}</p>
                </div>
                <div className="brief-field somente-leitura">
                  <span className="brief-rotulo">Fim previsto</span>
                  <p className="brief-valor">{dia(p.fimPrevistoEm) ?? <span className="sub">não informado</span>}</p>
                </div>
                <div className="brief-field somente-leitura full">
                  <span className="brief-rotulo">Escopo contratado</span>
                  <p className="brief-valor">{p.escopo || <span className="sub">não informado</span>}</p>
                </div>
              </div>
            )}

            {p.demandas.length > 0 ? (
              <ul className="entregaveis">
                {p.demandas.map((d) => (
                  <li key={d.id}>
                    <span className="mono">{d.code}</span> · {d.titulo}{" "}
                    {canManage && <span className="sub">({d.status.replaceAll("_", " ")})</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="painel-vazio">Nenhuma demanda ligada ainda. Ligue no card da demanda, campo “Projeto”.</p>
            )}

            {canManage && (
              <div className="campos-linha">
                <button type="button" className="btn-ghost" disabled={salvando}
                  onClick={() => salvar(p.id, "encerrado", !p.encerradoEm)}>
                  {p.encerradoEm ? "Reabrir projeto" : "Encerrar projeto"}
                </button>
              </div>
            )}
          </article>
        );
      })}

      {canManage && (
        <div className="linha-nova">
          <label htmlFor="novo-projeto" className="sr-only">Nome do novo projeto</label>
          <input id="novo-projeto" type="text" value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !salvando && criar()}
            placeholder="nome do projeto vendido à parte" />
          <button type="button" className="btn-secondary" onClick={criar} disabled={salvando || !novoNome.trim()}>
            Cadastrar projeto
          </button>
        </div>
      )}
    </section>
  );
}
