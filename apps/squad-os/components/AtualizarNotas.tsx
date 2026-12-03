"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { EstadoPedido } from "@/lib/atualizar";

// Botão "Atualizar agora" do Contas a receber. A leitura das notas roda na VM
// (conciliação contábil); a tela pede, acompanha a cada poucos segundos e
// recarrega a lista quando a VM termina. Estado por texto, nunca só cor.

const INTERVALO_MS = 6000;

/** `inicial` vem do servidor (último pedido), então a tela já abre mostrando o estado certo. */
export function AtualizarNotas({ inicial }: { inicial: EstadoPedido }) {
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoPedido>(inicial);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const anterior = useRef<EstadoPedido["estado"]>(inicial.estado);

  const ler = useCallback(async () => {
    const r = await fetch("/api/financeiro/receber/atualizar").catch(() => null);
    if (r?.ok) setEstado(await r.json());
  }, []);

  const emAndamento = estado.estado === "aguardando" || estado.estado === "rodando";

  useEffect(() => {
    if (!emAndamento) return;
    const t = setInterval(ler, INTERVALO_MS);
    return () => clearInterval(t);
  }, [emAndamento, ler]);

  // Terminou agora (não é só o estado antigo de um pedido anterior): recarrega a lista.
  useEffect(() => {
    if ((anterior.current === "aguardando" || anterior.current === "rodando") && estado.estado === "ok") router.refresh();
    anterior.current = estado.estado;
  }, [estado, router]);

  async function pedir() {
    setEnviando(true);
    setErro("");
    const r = await fetch("/api/financeiro/receber/atualizar", { method: "POST" }).catch(() => null);
    setEnviando(false);
    if (!r) return setErro("Não foi possível pedir agora — tente de novo.");
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) return setErro(corpo.error ?? "Não foi possível pedir agora.");
    anterior.current = "aguardando";
    setEstado(corpo);
  }

  const texto =
    estado.estado === "aguardando"
      ? "Pedido enviado. A leitura das notas começa em até 1 minuto e leva alguns minutos."
      : estado.estado === "rodando"
        ? "Lendo os documentos da contabilidade… a lista atualiza sozinha quando terminar."
        : estado.estado === "sem_resposta"
          ? "A leitura não respondeu em 15 minutos. Tente de novo; se repetir, avise o time de Tech."
          : estado.estado === "erro"
            ? `A última leitura não terminou bem. ${estado.detalhe}`
            : estado.estado === "ok"
              ? `Notas atualizadas em ${new Date(estado.atendidoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}.`
              : "";

  return (
    <div className="atualizar-notas">
      <button type="button" className="btn-ghost" onClick={pedir} disabled={enviando || emAndamento}>
        {emAndamento ? "Atualizando…" : "Atualizar agora"}
      </button>
      {(erro || texto) && (
        <p className={erro || estado.estado === "erro" || estado.estado === "sem_resposta" ? "form-erro" : "sub"} role="status" aria-live="polite">
          {erro || texto}
        </p>
      )}
    </div>
  );
}
