"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Projeto avulso da demanda no modal (model Projeto). Só aparece para o time
 * e só quando o cliente tem projeto à parte do contrato principal. A troca não
 * mexe na esteira: muda em qual progresso a demanda conta.
 */
export function ProjetoDaDemanda({
  demandaId,
  projetoId,
  projetos,
}: {
  demandaId: string;
  projetoId: string | null;
  projetos: { id: string; nome: string; encerradoEm: Date | string | null }[];
}) {
  const router = useRouter();
  const [valor, setValor] = useState(projetoId ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  // Encerrado só aparece se já for o projeto desta demanda.
  const opcoes = projetos.filter((p) => !p.encerradoEm || p.id === projetoId);
  if (opcoes.length === 0) return null;

  async function trocar(novo: string) {
    const anterior = valor;
    setValor(novo);
    setSalvando(true);
    setErro("");
    const res = await fetch(`/api/demandas/${demandaId}/projeto`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projetoId: novo || null }),
    }).catch(() => null);
    setSalvando(false);
    if (!res || !res.ok) {
      const body = res ? await res.json().catch(() => ({})) : {};
      setValor(anterior);
      setErro(body.error || "não deu para trocar o projeto");
      return;
    }
    router.refresh();
  }

  return (
    <span className="dono-campo">
      <label htmlFor={`projeto-${demandaId}`}>Projeto</label>
      <select id={`projeto-${demandaId}`} value={valor} disabled={salvando} onChange={(e) => trocar(e.target.value)}>
        <option value="">contrato principal</option>
        {opcoes.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
      {erro && (
        <span className="auth-note error" role="alert">
          {erro}
        </span>
      )}
    </span>
  );
}
