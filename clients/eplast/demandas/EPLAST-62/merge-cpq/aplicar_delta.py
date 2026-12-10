#!/usr/bin/env python3
"""Aplica só o delta da EPLAST-62 em metadata recuperada da org de destino.

Não chama a Salesforce CLI e não implanta. Lê o retrieve da própria org,
acrescenta a seção, a coluna ou o valor de picklist que ainda não existe, e
grava a cópia mesclada em outra pasta. O restante do arquivo fica como estava.
Rodar de novo não duplica.

A origem tem de ser um retrieve da org de destino, numa pasta temporária.
O force-app do repositório não serve: a fotografia da dev foi tirada do pacote
justamente para não ir para a QAS nem para a produção.
"""

from __future__ import annotations

import argparse
import difflib
import re
import sys
from pathlib import Path

LAYOUT_COTACAO = "layouts/SBQQ__Quote__c-SBQQ__Quote Layout.layout-meta.xml"
LAYOUT_CPQ = "layouts/Product2-SBQQ__CPQ Product Layout.layout-meta.xml"
LAYOUT_PRODUTO = "layouts/Product2-Product Layout.layout-meta.xml"
FIELDSET = "objects/SBQQ__QuoteLine__c/fieldSets/SBQQ__LineEditor.fieldSet-meta.xml"

CAMPOS_COTACAO = (
    "TotalIBS__c",
    "TotalCBS__c",
    "TotalWithIBSCBS__c",
    "TaxWarningLines__c",
    "TaxWarningMessage__c",
    "TaxInformativeNote__c",
)
COLUNAS_EDITOR = (
    "ICMSRate__c",
    "NetPriceExICMS__c",
    "IBSAmount__c",
    "CBSAmount__c",
    "TaxWarning__c",
)
# Valores que a demanda acrescenta. O que a org já tem permanece.
PICKLISTS: dict[str, tuple[str, ...]] = {
    "objects/SBQQ__PriceRule__c/fields/SBQQ__LookupObject__c.field-meta.xml": (
        "ICMSRate__c",
        "IBSCBSRate__c",
    ),
    "objects/SBQQ__LookupQuery__c/fields/SBQQ__TestedField__c.field-meta.xml": (
        "BranchState__c",
        "DestinationState__c",
        "TaxReferenceDate__c",
    ),
    "objects/SBQQ__LookupQuery__c/fields/SBQQ__LookupField__c.field-meta.xml": (
        "OriginState__c",
        "DestinationState__c",
        "StartDate__c",
        "EndDate__c",
    ),
    "objects/SBQQ__PriceAction__c/fields/SBQQ__SourceLookupField__c.field-meta.xml": (
        "Rate__c",
        "BaseReduction__c",
        "CBSRate__c",
        "IBSStateRate__c",
        "IBSMunicipalRate__c",
        "PISCOFINSRate__c",
        "PISCOFINSIncludesICMS__c",
    ),
    "objects/SBQQ__PriceCondition__c/fields/SBQQ__Field__c.field-meta.xml": (
        "IsInterstateSale__c",
        "DestinationState__c",
        "GoodsOrigin__c",
        "ICMSRate__c",
        "CBSRate__c",
        "PISCOFINSIncludesICMS__c",
    ),
    "objects/SBQQ__PriceAction__c/fields/SBQQ__Field__c.field-meta.xml": (
        "ICMSRate__c",
        "ICMSBaseReduction__c",
        "ICMSEffectiveRate__c",
        "NetPriceExICMS__c",
        "IBSCBSBase__c",
        "CBSRate__c",
        "IBSStateRate__c",
        "IBSMunicipalRate__c",
        "PISCOFINSRate__c",
        "PISCOFINSIncludesICMS__c",
        "CBSAmount__c",
        "IBSStateAmount__c",
        "IBSMunicipalAmount__c",
        "IBSAmount__c",
        "TaxWarning__c",
    ),
}
PICKLIST_DEPENDENTE = "objects/SBQQ__PriceAction__c/fields/SBQQ__Field__c.field-meta.xml"
CONTROLLING_LINHA = "Quote Line"

ARQUIVOS: tuple[str, ...] = (
    LAYOUT_COTACAO,
    LAYOUT_CPQ,
    LAYOUT_PRODUTO,
    FIELDSET,
    *PICKLISTS.keys(),
)

SECAO_COTACAO = """\
    <layoutSections>
        <customLabel>true</customLabel>
        <detailHeading>true</detailHeading>
        <editHeading>true</editHeading>
        <label>Impostos (informativo)</label>
        <layoutColumns>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TotalIBS__c</field>
            </layoutItems>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TotalCBS__c</field>
            </layoutItems>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TotalWithIBSCBS__c</field>
            </layoutItems>
        </layoutColumns>
        <layoutColumns>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TaxWarningLines__c</field>
            </layoutItems>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TaxWarningMessage__c</field>
            </layoutItems>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>TaxInformativeNote__c</field>
            </layoutItems>
        </layoutColumns>
        <style>TwoColumnsTopToBottom</style>
    </layoutSections>
"""

SECAO_PRODUTO_CPQ = """\
    <layoutSections>
        <customLabel>true</customLabel>
        <detailHeading>true</detailHeading>
        <editHeading>true</editHeading>
        <label>Impostos (origem fiscal)</label>
        <layoutColumns>
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>GoodsOrigin__c</field>
            </layoutItems>
        </layoutColumns>
        <layoutColumns></layoutColumns>
        <style>TwoColumnsTopToBottom</style>
    </layoutSections>
"""

ITEM_ORIGEM = """\
            <layoutItems>
                <behavior>Readonly</behavior>
                <field>GoodsOrigin__c</field>
            </layoutItems>
"""


class DeltaError(Exception):
    """O retrieve não tem a âncora esperada. O passo manual do runbook resolve."""


def raiz_do_repositorio() -> Path:
    atual = Path(__file__).resolve()
    for pasta in [atual, *atual.parents]:
        if (pasta / ".git").exists():
            return pasta
    raise DeltaError("não achei a raiz do repositório a partir deste script")


def pacote_do_repositorio() -> Path:
    return raiz_do_repositorio() / "clients" / "eplast" / "force-app"


def dentro_do_pacote(caminho: Path) -> bool:
    resolvido = caminho.resolve()
    pacote = pacote_do_repositorio()
    return resolvido == pacote or pacote in resolvido.parents


def localizar(origem: Path, relativo: str) -> Path | None:
    for base in (origem, origem / "main" / "default", origem / "force-app" / "main" / "default"):
        candidato = base / relativo
        if candidato.is_file():
            return candidato
    return None


def _nl(texto: str) -> str:
    return "\r\n" if "\r\n" in texto else "\n"


def _com_nl(bloco: str, texto: str) -> str:
    return bloco.replace("\n", _nl(texto))


def _tem(texto: str, tag: str, nome: str) -> bool:
    return re.search(rf"<{tag}>\s*{re.escape(nome)}\s*</{tag}>", texto) is not None


def _posicao_unica(texto: str, ancora: str, contexto: str) -> int:
    achados = [m.start() for m in re.finditer(re.escape(ancora), texto)]
    if len(achados) != 1:
        raise DeltaError(
            f"{contexto}: esperava uma ocorrência de {ancora}, achei {len(achados)}. "
            "Faça o passo manual do runbook de implantação."
        )
    return achados[0]


def _inserir(texto: str, posicao: int, bloco: str) -> str:
    return texto[:posicao] + _com_nl(bloco, texto) + texto[posicao:]


def _papel_do_campo(texto: str, nome: str) -> str | None:
    achados = list(re.finditer(rf"<field>\s*{re.escape(nome)}\s*</field>", texto))
    if not achados:
        return None
    if len(achados) != 1:
        raise DeltaError(f"field set: {nome} aparece {len(achados)} vezes. Faça o passo manual.")
    antes = texto[: achados[0].start()]
    exibido = antes.rfind("<displayedFields>")
    disponivel = antes.rfind("<availableFields>")
    if exibido > disponivel:
        return "displayed"
    if disponivel > exibido:
        return "available"
    return "outro"


def _remover_bloco(texto: str, abre: str, fecha: str, pos_interno: int) -> str:
    inicio = texto.rfind(abre, 0, pos_interno)
    fim = texto.find(fecha, pos_interno)
    if inicio < 0 or fim < 0:
        raise DeltaError(f"não fechei o bloco {abre} em torno da posição {pos_interno}")
    fim += len(fecha)
    if texto[fim : fim + 2] == "\r\n":
        fim += 2
    elif texto[fim : fim + 1] == "\n":
        fim += 1
    return texto[:inicio] + texto[fim:]


def _fim_do_bloco(texto: str, abre: str, fecha: str, pos_interno: int) -> int:
    inicio = texto.rfind(abre, 0, pos_interno)
    fim = texto.find(fecha, pos_interno)
    if inicio < 0 or fim < 0:
        raise DeltaError(f"não achei o bloco {abre} que contém a âncora")
    fim += len(fecha)
    if texto[fim : fim + 2] == "\r\n":
        fim += 2
    elif texto[fim : fim + 1] == "\n":
        fim += 1
    return fim


def _bloco_coluna(nome: str) -> str:
    return (
        "    <displayedFields>\n"
        f"        <field>{nome}</field>\n"
        "        <isFieldManaged>false</isFieldManaged>\n"
        "        <isRequired>false</isRequired>\n"
        "    </displayedFields>\n"
    )


def _bloco_valor(nome: str) -> str:
    return (
        "            <value>\n"
        f"                <fullName>{nome}</fullName>\n"
        "                <default>false</default>\n"
        f"                <label>{nome}</label>\n"
        "            </value>\n"
    )


def _bloco_setting(nome: str) -> str:
    return (
        "        <valueSettings>\n"
        f"            <controllingFieldValue>{CONTROLLING_LINHA}</controllingFieldValue>\n"
        f"            <valueName>{nome}</valueName>\n"
        "        </valueSettings>\n"
    )


def mesclar_secao(texto: str, rotulo: str, ancora: str, campos: tuple[str, ...], snippet: str, contexto: str) -> tuple[str, list[str]]:
    if _tem(texto, "label", rotulo):
        faltam = [campo for campo in campos if not _tem(texto, "field", campo)]
        if faltam:
            raise DeltaError(
                f"{contexto}: a seção {rotulo} já existe e faltam {', '.join(faltam)}. "
                "O script não reescreve seção pela metade; complete no passo manual."
            )
        return texto, []
    pos_rotulo = _posicao_unica(texto, f"<label>{ancora}</label>", contexto)
    inicio = texto.rfind("<layoutSections>", 0, pos_rotulo)
    if inicio < 0:
        raise DeltaError(f"{contexto}: não achei <layoutSections> da âncora {ancora}")
    return _inserir(texto, inicio, snippet), [f"seção {rotulo} antes de {ancora}"]


def mesclar_origem_produto(texto: str) -> tuple[str, list[str]]:
    if _tem(texto, "field", "GoodsOrigin__c"):
        return texto, []
    pos = _posicao_unica(texto, "<field>IPIRate__c</field>", LAYOUT_PRODUTO)
    fim = _fim_do_bloco(texto, "<layoutItems>", "</layoutItems>", pos)
    return _inserir(texto, fim, ITEM_ORIGEM), ["GoodsOrigin__c somente leitura depois de IPIRate__c"]


def mesclar_colunas(texto: str) -> tuple[str, list[str]]:
    notas: list[str] = []
    for nome in COLUNAS_EDITOR:
        papel = _papel_do_campo(texto, nome)
        if papel == "displayed":
            continue
        if papel == "available":
            pos = re.search(rf"<field>\s*{re.escape(nome)}\s*</field>", texto)
            if pos is None:
                raise DeltaError(f"field set: perdi {nome} ao promover de availableFields")
            texto = _remover_bloco(texto, "<availableFields>", "</availableFields>", pos.start())
            notas.append(f"{nome} saiu de availableFields")
        elif papel == "outro":
            raise DeltaError(f"field set: {nome} está fora de displayedFields e availableFields. Faça o passo manual.")
    faltam = [nome for nome in COLUNAS_EDITOR if _papel_do_campo(texto, nome) != "displayed"]
    if not faltam:
        return texto, notas
    bloco = "".join(_bloco_coluna(nome) for nome in faltam)
    if _papel_do_campo(texto, "Total_sem_IPI__c") == "displayed":
        pos = _posicao_unica(texto, "<field>Total_sem_IPI__c</field>", FIELDSET)
        texto = _inserir(texto, _fim_do_bloco(texto, "<displayedFields>", "</displayedFields>", pos), bloco)
        onde = "depois de Total_sem_IPI__c"
    elif _papel_do_campo(texto, "SBQQ__NetTotal__c") == "displayed":
        pos = _posicao_unica(texto, "<field>SBQQ__NetTotal__c</field>", FIELDSET)
        inicio = texto.rfind("<displayedFields>", 0, pos)
        if inicio < 0:
            raise DeltaError("field set: não achei o bloco de SBQQ__NetTotal__c")
        texto = _inserir(texto, inicio, bloco)
        onde = "antes de SBQQ__NetTotal__c"
    elif "<label>" in texto:
        pos = _posicao_unica(texto, "<label>", FIELDSET)
        texto = _inserir(texto, pos, bloco)
        onde = "antes do rótulo do field set (Total_sem_IPI__c e SBQQ__NetTotal__c não estão neste retrieve)"
    else:
        raise DeltaError("field set: sem Total_sem_IPI__c, sem SBQQ__NetTotal__c e sem <label>. Faça o passo manual.")
    notas.append(f"colunas {', '.join(faltam)} {onde}")
    return texto, notas


def mesclar_picklist(relativo: str, texto: str, valores: tuple[str, ...]) -> tuple[str, list[str]]:
    if "</valueSetDefinition>" not in texto:
        raise DeltaError(
            f"{relativo}: não achei </valueSetDefinition>. "
            "A picklist da org pode estar noutro formato. Faça o passo manual, só acrescentando valor."
        )
    faltam = [nome for nome in valores if not _tem(texto, "fullName", nome)]
    notas: list[str] = []
    if faltam:
        pos = _posicao_unica(texto, "</valueSetDefinition>", relativo)
        bloco = "".join(_bloco_valor(nome) for nome in faltam)
        texto = _inserir(texto, pos, bloco)
        notas.append("valores " + ", ".join(faltam))
    if relativo == PICKLIST_DEPENDENTE:
        sem_mapa = [nome for nome in valores if not _tem(texto, "valueName", nome)]
        if sem_mapa:
            pos = _posicao_unica(texto, "</valueSet>", relativo)
            bloco = "".join(_bloco_setting(nome) for nome in sem_mapa)
            texto = _inserir(texto, pos, bloco)
            notas.append(f"valueSettings de Quote Line para {', '.join(sem_mapa)}")
    return texto, notas


def mesclar(relativo: str, texto: str) -> tuple[str, list[str]]:
    if relativo == LAYOUT_COTACAO:
        return mesclar_secao(texto, "Impostos (informativo)", "System Information", CAMPOS_COTACAO, SECAO_COTACAO, relativo)
    if relativo == LAYOUT_CPQ:
        return mesclar_secao(texto, "Impostos (origem fiscal)", "Custom Links", ("GoodsOrigin__c",), SECAO_PRODUTO_CPQ, relativo)
    if relativo == LAYOUT_PRODUTO:
        return mesclar_origem_produto(texto)
    if relativo == FIELDSET:
        return mesclar_colunas(texto)
    if relativo in PICKLISTS:
        return mesclar_picklist(relativo, texto, PICKLISTS[relativo])
    raise DeltaError(f"arquivo fora do delta da EPLAST-62: {relativo}")


def _argumentos(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Aplica o delta da EPLAST-62 num retrieve da org de destino.")
    parser.add_argument("--origem", required=True, type=Path, help="Pasta do retrieve (projeto ou force-app/main/default)")
    parser.add_argument("--destino", required=True, type=Path, help="Pasta de saída, fora do force-app do repositório")
    parser.add_argument("--mostrar-diff", action="store_true", help="Imprime o diff unificado de cada arquivo")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = _argumentos(sys.argv[1:] if argv is None else argv)
    origem: Path = args.origem
    destino: Path = args.destino
    if dentro_do_pacote(origem):
        print(
            "::error::origem é o force-app do repositório. Recupere a org de destino numa pasta temporária. "
            "A fotografia da dev não é a da QAS nem a da produção.",
            file=sys.stderr,
        )
        return 2
    if dentro_do_pacote(destino):
        print("::error::destino não pode ficar dentro do force-app do repositório: esse diretório entra no pacote.", file=sys.stderr)
        return 2
    faltando = [relativo for relativo in ARQUIVOS if localizar(origem, relativo) is None]
    if faltando:
        print("::error::retrieve incompleto. Faltou:", file=sys.stderr)
        for relativo in faltando:
            print(f"  {relativo}", file=sys.stderr)
        return 2
    mesclados: list[tuple[str, str, str, list[str]]] = []
    try:
        for relativo in ARQUIVOS:
            texto = localizar(origem, relativo).read_text(encoding="utf-8")
            novo, notas = mesclar(relativo, texto)
            mesclados.append((relativo, texto, novo, notas))
    except DeltaError as exc:
        print(f"::error::{exc}", file=sys.stderr)
        return 2
    for relativo, texto, novo, notas in mesclados:
        saida = destino / relativo
        saida.parent.mkdir(parents=True, exist_ok=True)
        saida.write_text(novo, encoding="utf-8")
        if notas:
            print(f"{relativo}: " + "; ".join(notas))
        else:
            print(f"{relativo}: sem mudança")
        if args.mostrar_diff and novo != texto:
            diff = difflib.unified_diff(
                texto.splitlines(keepends=True),
                novo.splitlines(keepends=True),
                fromfile=f"a/{relativo}",
                tofile=f"b/{relativo}",
            )
            sys.stdout.writelines(diff)
            if not novo.endswith(("\n", "\r\n")):
                print()
    return 0


if __name__ == "__main__":
    sys.exit(main())
