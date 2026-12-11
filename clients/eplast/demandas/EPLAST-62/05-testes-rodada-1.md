**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1)

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy). Nenhum registro real foi lido ou alterado. A QAS ainda não tem os pré-requisitos de ambiente da demanda (passo Q2/Q3 do plano de build, dono: consultor). Sem eles o cálculo não pode ser exercitado, e o critério principal (C1 a C9, C13, C14) fica sem prova. Todas as falhas abaixo são de ambiente; nenhuma é de construção.

## Falhas

### FALHA 1 (crítica) — QAS sem as 7 regras de preço IBSCBS e sem as tabelas de alíquotas
**Origem:** ambiente

Reproduzir: `SELECT COUNT() FROM SBQQ__PriceRule__c` na QAS = 3 (todas existentes antes, nenhuma `IBSCBS%`, 0 com nome IBSCBS); `ICMSRate__c` = 0 registros; `IBSCBSRate__c` = 0 registros. Esperado (plano de build, PR-1/Q3): regras carregadas por `carga/cpq-config.apex` (ATIVO = true) e tabelas por `carga/tabelas-aliquotas.apex`. Sem elas nenhuma cotação calcula IBS/CBS/ICMS. Quem resolve: consultor, rodando as duas cargas na QAS e alterando o modelo "Eplast" (roteiro do documento técnico 7.2). Não carreguei eu: as regras ativas passam a valer para as cotações reais copiadas na QAS, e a carga é passo declarado do consultor.

### FALHA 2 (crítica) — cálculo do CPQ pelo usuário da esteira: não exercitado
**Origem:** ambiente

Na dev o cálculo falhou com `SBSecurityException` de leitura de `SBQQ__PriceRule__c` para o usuário da esteira (verificação, pendência 1). Na QAS esse usuário tem os mesmos permission sets do CPQ (`SteelBrickCPQUser`, `SalesforceCPQUserAccess`, `SteelBrickCPQCustomerUser`), então a limitação deve se repetir. Mesmo assim, sem a FALHA 1 resolvida não há o que calcular. Depois da carga, o cálculo deve ser conferido pelo editor de linhas por um usuário que calcula cotações (roteiro do cliente). Não tentei a tela: o dado a calcular não existe.

### FALHA 3 (média) — C11 sem usuário não administrador comercial (PR-4)
**Origem:** ambiente

Não há usuário de teste comercial designado na QAS. Fica só a prova estrutural da verificação (só `PS_Fiscal_TabelaImpostos` edita as tabelas). Quem resolve: consultor.

## Conferência do pacote implantado (`05-deploy-qa.md`, deploy `0AfHa00000EZ4aAKAT`)

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| D1 Objetos | `EntityDefinition` com `ICMSRate__c`, `IBSCBSRate__c` | 2 existem | 2 retornados | passou |
| D2 Campos | Tooling `CustomField` por nome (CBSAmount, IBSAmount, IBSCBSBase, ICMSRate, NetPriceExICMS, TaxWarning, GoodsOrigin em Product2 e linha, TotalIBS, TotalCBS, TotalWithIBSCBS, TaxWarningMessage, IsInterstateSale, DestinationState, BranchStateCode) | existem | 16 linhas retornadas, todos presentes | passou (amostra) |
| D3 Permission sets | `PermissionSet` por nome | `PS_Comercial_ImpostosCotacao`, `PS_Fiscal_OrigemProduto`, `PS_Fiscal_TabelaImpostos` | os 3 retornados | passou |
| C12 Origem 9 recusada | Atribuí `PS_Fiscal_OrigemProduto` a mim; criei Product2 `TESTE EPLAST-62 QA origem` com origem 5; atualizei para 9 | recusa | `Origem da mercadoria: bad value for restricted picklist field: 9`; origem continuou 5 | passou |
| C1 a C9, C13, C14 | cálculo da cotação | alíquotas, base, CBS, IBS, totais | QAS sem regras e sem tabelas | não executado (FALHA 1) |
| C10 regressão IPI/total | diff estrutural (verificação, dev): nenhum Flow, classe ou trigger alterado | iguais | estrutural passou; numérico não executado | parcial |
| C11 | ver FALHA 3 | recusa | só estrutural | não executado |
| Regressão EPLAST-37 | `Protheus` ganhou só bloco aditivo `GoodsOrigin__c` (diff da verificação) | sem remoção | confirmado na verificação | passou |

Sem tela: não abri o navegador, porque não há cotação calculável na QAS.

## Mudanças feitas no usuário de execução (`005bJ00000piKAaQAM`) e desfeitas

- Atribuí `PS_Fiscal_OrigemProduto` (antes: não atribuído) e removi ao final; conferido 0 atribuições `PS_Fiscal%`. Mais nada alterado (perfil, outros permission sets, `ProtheusSellerId__c`, Marketing User intocados). `PS_Comercial_ImpostosCotacao` não foi atribuído a mim na QAS.

## O que pode ter saído da org

Nada: sem Flow, Apex, callout ou e-mail na cadeia. Criei e apaguei 1 produto de teste (`Product2`, apagado na mesma sessão) e 1 atribuição de permission set (removida).

## Para a próxima rodada

Consultor: Q2/Q3 (atribuir permission sets aos usuários que calculam, rodar `carga/cpq-config.apex` e `carga/tabelas-aliquotas.apex`, ajustar o modelo, designar usuário do C11), depois pedir novo teste. Como nenhuma falha é de construção, a demanda não volta ao builder.
