"""O delta da EPLAST-62 entra na org de destino sem levar a fotografia da dev.

O que estes testes protegem: o merge só acrescenta seção, coluna e valor de
picklist; o que a org já tem fica; rodar de novo não duplica; e os dez arquivos
do CPQ não voltam para o force-app que a esteira implanta.
"""

import importlib.util
from pathlib import Path

import pytest

_SCRIPT = Path(__file__).resolve().parents[1] / "clients/eplast/demandas/EPLAST-62/merge-cpq/aplicar_delta.py"
_spec = importlib.util.spec_from_file_location("aplicar_delta_eplast62", _SCRIPT)
aplicar = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(aplicar)

RAIZ = Path(__file__).resolve().parents[1]
FORCE = RAIZ / "clients/eplast/force-app/main/default"
DEMANDA = RAIZ / "clients/eplast/demandas/EPLAST-62"


def _escrever(pasta: Path, relativo: str, texto: str) -> None:
    arquivo = pasta / relativo
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_text(texto, encoding="utf-8")


def _picklist(valor_legado: str, settings: str = "") -> str:
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<CustomField xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>SBQQ__Field__c</fullName>
    <type>Picklist</type>
    <valueSet>
        <valueSetDefinition>
            <sorted>false</sorted>
            <value>
                <fullName>{valor_legado}</fullName>
                <default>false</default>
                <label>{valor_legado}</label>
            </value>
            <value>
                <fullName>CBSRate__c</fullName>
                <default>false</default>
                <label>CBSRate__c</label>
            </value>
        </valueSetDefinition>
        {settings}    </valueSet>
</CustomField>
"""


def _retrieve_qas(pasta: Path) -> None:
    _escrever(
        pasta,
        aplicar.LAYOUT_COTACAO,
        """<?xml version="1.0" encoding="UTF-8"?>
<Layout xmlns="http://soap.sforce.com/2006/04/metadata">
    <excludeButtons>Submit</excludeButtons>
    <layoutSections>
        <label>Recorte da QAS</label>
        <layoutColumns>
            <layoutItems>
                <field>SBQQ__Notes__c</field>
            </layoutItems>
        </layoutColumns>
    </layoutSections>
    <layoutSections>
        <label>System Information</label>
        <layoutColumns>
            <layoutItems>
                <field>CreatedById</field>
            </layoutItems>
        </layoutColumns>
    </layoutSections>
</Layout>
""",
    )
    _escrever(
        pasta,
        aplicar.LAYOUT_CPQ,
        """<?xml version="1.0" encoding="UTF-8"?>
<Layout xmlns="http://soap.sforce.com/2006/04/metadata">
    <layoutSections>
        <label>Dados da QAS</label>
        <layoutColumns>
            <layoutItems>
                <field>Family</field>
            </layoutItems>
        </layoutColumns>
    </layoutSections>
    <layoutSections>
        <label>Custom Links</label>
        <layoutColumns/>
    </layoutSections>
</Layout>
""",
    )
    _escrever(
        pasta,
        aplicar.LAYOUT_PRODUTO,
        """<?xml version="1.0" encoding="UTF-8"?>
<Layout xmlns="http://soap.sforce.com/2006/04/metadata">
    <layoutSections>
        <label>Product Information</label>
        <layoutColumns>
            <layoutItems>
                <behavior>Edit</behavior>
                <field>IPIRate__c</field>
            </layoutItems>
            <layoutItems>
                <behavior>Edit</behavior>
                <field>LegacyQAS__c</field>
            </layoutItems>
        </layoutColumns>
    </layoutSections>
</Layout>
""",
    )
    _escrever(
        pasta,
        aplicar.FIELDSET,
        """<?xml version="1.0" encoding="UTF-8"?>
<FieldSet xmlns="http://soap.sforce.com/2006/04/metadata">
    <fullName>SBQQ__LineEditor</fullName>
    <availableFields>
        <field>IBSAmount__c</field>
        <isFieldManaged>false</isFieldManaged>
        <isRequired>false</isRequired>
    </availableFields>
    <availableFields>
        <field>SBQQ__AdditionalDiscount__c</field>
        <isFieldManaged>false</isFieldManaged>
        <isRequired>false</isRequired>
    </availableFields>
    <displayedFields>
        <field>Total_sem_IPI__c</field>
        <isFieldManaged>false</isFieldManaged>
        <isRequired>false</isRequired>
    </displayedFields>
    <displayedFields>
        <field>LegacyCol__c</field>
        <isFieldManaged>false</isFieldManaged>
        <isRequired>false</isRequired>
    </displayedFields>
    <displayedFields>
        <field>SBQQ__NetTotal__c</field>
        <isFieldManaged>false</isFieldManaged>
        <isRequired>false</isRequired>
    </displayedFields>
    <label>Line Editor</label>
</FieldSet>
""",
    )
    setting = """<valueSettings>
            <controllingFieldValue>Quote</controllingFieldValue>
            <controllingFieldValue>Quote Line</controllingFieldValue>
            <valueName>Unit Price</valueName>
        </valueSettings>
"""
    for relativo, valores in aplicar.PICKLISTS.items():
        legado = "LegadoQAS__c" if relativo != aplicar.PICKLIST_DEPENDENTE else "Unit Price"
        settings = setting if relativo == aplicar.PICKLIST_DEPENDENTE else ""
        _escrever(pasta, relativo, _picklist(legado, settings))
        assert valores


def test_merge_preserva_o_que_a_org_tem_e_e_idempotente(tmp_path):
    origem = tmp_path / "retrieve"
    _retrieve_qas(origem)
    destino = tmp_path / "mesclado"
    assert aplicar.main(["--origem", str(origem), "--destino", str(destino)]) == 0

    cotacao = (destino / aplicar.LAYOUT_COTACAO).read_text(encoding="utf-8")
    assert cotacao.count("<label>Impostos (informativo)</label>") == 1
    assert cotacao.index("Impostos (informativo)") < cotacao.index("System Information")
    assert "Recorte da QAS" in cotacao and "CreatedById" in cotacao and "Submit" in cotacao
    for campo in aplicar.CAMPOS_COTACAO:
        assert cotacao.count(f"<field>{campo}</field>") == 1

    cpq = (destino / aplicar.LAYOUT_CPQ).read_text(encoding="utf-8")
    assert cpq.count("<label>Impostos (origem fiscal)</label>") == 1
    assert "Dados da QAS" in cpq and "<field>GoodsOrigin__c</field>" in cpq

    produto = (destino / aplicar.LAYOUT_PRODUTO).read_text(encoding="utf-8")
    assert produto.count("<field>GoodsOrigin__c</field>") == 1
    assert produto.index("IPIRate__c") < produto.index("GoodsOrigin__c") < produto.index("LegacyQAS__c")

    editor = (destino / aplicar.FIELDSET).read_text(encoding="utf-8")
    assert "LegacyCol__c" in editor and "SBQQ__AdditionalDiscount__c" in editor
    bloco_ibs = editor[editor.index("<field>IBSAmount__c</field>") - 80 : editor.index("<field>IBSAmount__c</field>")]
    assert "displayedFields" in bloco_ibs
    assert editor.count("<field>IBSAmount__c</field>") == 1
    pos_ipi = editor.index("<field>Total_sem_IPI__c</field>")
    pos_coluna = editor.index("<field>ICMSRate__c</field>")
    pos_legado = editor.index("<field>LegacyCol__c</field>")
    assert pos_ipi < pos_coluna < pos_legado

    origem_lookup = (destino / "objects/SBQQ__PriceAction__c/fields/SBQQ__SourceLookupField__c.field-meta.xml").read_text(encoding="utf-8")
    assert origem_lookup.count("<fullName>Rate__c</fullName>") == 1
    assert origem_lookup.count("<fullName>CBSRate__c</fullName>") == 1
    assert "<fullName>LegadoQAS__c</fullName>" in (destino / "objects/SBQQ__PriceCondition__c/fields/SBQQ__Field__c.field-meta.xml").read_text(encoding="utf-8")

    acao = (destino / aplicar.PICKLIST_DEPENDENTE).read_text(encoding="utf-8")
    assert acao.count("<valueName>Unit Price</valueName>") == 1
    assert "Quote</controllingFieldValue>" in acao
    assert acao.count("<valueName>TaxWarning__c</valueName>") == 1
    assert acao.count("<fullName>TaxWarning__c</fullName>") == 1

    de_novo = tmp_path / "segunda"
    assert aplicar.main(["--origem", str(destino), "--destino", str(de_novo)]) == 0
    for relativo in aplicar.ARQUIVOS:
        assert (destino / relativo).read_text(encoding="utf-8") == (de_novo / relativo).read_text(encoding="utf-8")


def test_ancora_ausente_nao_grava_destino(tmp_path):
    origem = tmp_path / "retrieve"
    _retrieve_qas(origem)
    (origem / aplicar.LAYOUT_COTACAO).write_text("<Layout><label>Outra</label></Layout>\n", encoding="utf-8")
    destino = tmp_path / "mesclado"
    assert aplicar.main(["--origem", str(origem), "--destino", str(destino)]) == 2
    assert not destino.exists()


def test_recusa_force_app_do_repositorio(tmp_path, capsys):
    codigo = aplicar.main(["--origem", str(FORCE.parent), "--destino", str(tmp_path / "fora")])
    assert codigo == 2
    assert "force-app" in capsys.readouterr().err
    codigo = aplicar.main(["--origem", str(tmp_path), "--destino", str(FORCE / "saida")])
    assert codigo == 2


def test_pacote_nao_contem_os_arquivos_do_cpq():
    for relativo in aplicar.ARQUIVOS:
        arquivo = FORCE / relativo
        if relativo == aplicar.LAYOUT_PRODUTO:
            assert arquivo.is_file()
            assert "GoodsOrigin__c" not in arquivo.read_text(encoding="utf-8")
        else:
            assert not arquivo.exists(), relativo


def test_vigencia_ativo_e_sentinela_de_teste():
    config = (DEMANDA / "carga/cpq-config.apex").read_text(encoding="utf-8")
    assert "Boolean ATIVO = true" not in config
    assert "IsSandbox" in config
    assert "'TaxReferenceDate__c','greater or equals','StartDate__c'" in config
    assert "'TaxReferenceDate__c','less or equals','EndDate__c'" in config
    assert "'TaxReferenceDate__c','less or equals','StartDate__c'" not in config
    assert "'TaxReferenceDate__c','greater or equals','EndDate__c'" not in config
    assert "SBQQ__TestedField__c = x[2]" in config
    assert "SBQQ__LookupField__c = x[4]" in config

    tabelas = (DEMANDA / "carga/tabelas-aliquotas.apex").read_text(encoding="utf-8")
    assert "IsSandbox" in tabelas
    assert "PIS_2026 == 0.65" in tabelas
    assert "COFINS_2026 == 3.00" in tabelas
    assert "INCLUIR_GO_AC" in tabelas
    assert "Nada foi gravado" in tabelas
    assert "'SP' => 18" in tabelas and "'GO' => 17" in tabelas and "'ES' => 17" in tabelas
    guarda = tabelas[tabelas.index("if (!sandbox") : tabelas.index("Nada foi gravado")]
    assert "18" not in guarda and "interna" not in guarda
    assert "não entram nessa trava" in tabelas

    runbook = (DEMANDA / "runbook-implantacao.md").read_text(encoding="utf-8")
    assert "Conferência das alíquotas internas" in runbook
    assert "SP 18" in runbook and "GO 17" in runbook and "ES 17" in runbook
    assert "Não implante `layouts/Product2-Product Layout.layout-meta.xml` na `sbx-eplast-dev`" in runbook
    assert "Exclua `Product2-Product Layout`" in runbook
    assert "merge por org" in runbook

    correcao = (DEMANDA / "carga/corrigir-vigencia-dev.apex").read_text(encoding="utf-8")
    assert "eplast--qa." in correcao
    assert "--qas" in correcao
    assert "greater or equals" in correcao
    assert "less or equals" in correcao
    assert "delete [" not in correcao.lower()
    assert "consultas.size() != 4" in correcao


def test_dez_arquivos_e_so_eles():
    assert len(aplicar.ARQUIVOS) == 10
    assert len(set(aplicar.ARQUIVOS)) == 10
