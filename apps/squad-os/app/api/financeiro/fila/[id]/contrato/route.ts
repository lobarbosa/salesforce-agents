import { NextResponse, type NextRequest } from "next/server";
import { acessoDaArea } from "@/lib/area";
import { registrarContratoAssinado } from "@/lib/faturamento-data";

// Registrar o contrato assinado da tarefa. Corpo JSON:
// { assinadoEm: "AAAA-MM-DD", tomador: "razão social como na nota", parcelas: [{ valor: "1.234,56", vencimento: "AAAA-MM-DD" }],
//   confirmarDiferenca?: boolean }
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await acessoDaArea("financeiro");
  if (acesso.erro) return acesso.erro;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const parcelas = Array.isArray(body.parcelas) ? body.parcelas.slice(0, 100) : [];
  const r = await registrarContratoAssinado(
    id,
    {
      assinadoEm: String(body.assinadoEm ?? ""),
      tomador: String(body.tomador ?? ""),
      parcelas: parcelas.map((p: Record<string, unknown>) => ({ valor: String(p?.valor ?? ""), vencimento: String(p?.vencimento ?? "") })),
      confirmarDiferenca: body.confirmarDiferenca === true,
    },
    { role: acesso.usuario.role, email: acesso.usuario.email }
  );
  if ("erro" in r) return NextResponse.json({ error: r.erro }, { status: r.status });
  return NextResponse.json({ ok: true });
}
