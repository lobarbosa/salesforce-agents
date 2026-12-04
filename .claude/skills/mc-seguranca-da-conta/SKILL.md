---
name: mc-seguranca-da-conta
description: Como desenhar a segurança de uma conta de Marketing Cloud — hierarquia de unidades de negócio com unidade de teste, matriz de acesso por função e unidade, pacotes instalados com escopo mínimo e segredo guardado, e as configurações de login, sessão, IP, FTP, saída de usuários e auditoria — no documento clients/<cliente>/mc-acesso.md que o validador confere. Use depois da revisão mc-arquitetura-da-conta, antes da versão 2 (unidade de teste com pacote da esteira), e sempre que a conta ganhar unidade, papel ou integração.
---

# Segurança da conta e das unidades de negócio

Leia antes `.claude/skills/marketing-cloud-doutrina/SKILL.md` e `mc-arquitetura-da-conta`. A
revisão diz **como está**; esta skill escreve **como deve ficar**: o desenho de acesso que o
cliente aprova e que alguém aplica na conta. O agente não aplica nada (a conta é produção e a
versão 1 não se conecta). Quem aplica é o administrador da conta, com o cliente.

Fontes lidas em 2026-11-28 (developer.salesforce.com):
- "Create and Install Packages"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/install-packages.html)
- "Installed Package Definitions"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/installed-packages-definitions.html)
- "API Integration"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/api-integration.html)
- "API Integration Permission Scopes"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/data-access-permissions.html)

## O que a documentação diz sobre pacotes instalados

- Criar ou instalar pacote exige a permissão **Installed Package | Administer**, que já vem
  nos papéis Administrator e Marketing Cloud Administrator. Quem a tem e acessa todas as
  unidades **instala e desinstala em todas**; apagar um pacote o remove de todas as contas da
  empresa.
- Componente de app ou de integração **não se remove** do pacote depois de adicionado: um
  pacote por integração, nunca um pacote "geral" que acumula componentes.
- **Pacote aprimorado** (todos os criados depois de 1º de agosto de 2019) usa OAuth 2.0;
  **pacote legado não tem OAuth 2.0** e usa rotas antigas de autenticação. A integração
  **servidor a servidor** de um pacote aprimorado pode agir em nome de **todas as unidades**:
  restringir a quais unidades ela tem acesso é decisão do desenho.
- **Escopo**: o pacote só acessa o que foi marcado, e a recomendação é marcar só o que a
  integração precisa (e-mail, jornadas, automações, Data Extensions, cada um com leitura,
  escrita, envio ou execução). Integração web ou pública age com a interseção das permissões
  do app e do usuário.
- **Client ID e secret** se guardam com segurança; nunca no lado do cliente (JavaScript, app).

## O que o desenho traz (`clients/<cliente>/mc-acesso.md`)

```markdown
# Marketing Cloud – <cliente>: acesso e segurança

**Data:** AAAA-MM-DD · **Aprovado por:** <papel no cliente> · **Base:** mc-assessment de <data>

## Unidades de negócio
| Unidade | Para que serve | Dado real | Remetente | Dono |
| --- | --- | --- | --- | --- |
| Acme Brasil | envio da marca no Brasil | sim | news.acme.com.br | marketing do cliente |
| Acme Teste | teste da esteira e do time | não | teste.acme.com.br | consultor |

## Matriz de acesso
| Função | Unidade | Papel | Permissões além do papel | Por quê | Pessoas |
| --- | --- | --- | --- | --- | --- |
| Administração da conta | todas | Marketing Cloud Administrator | nenhuma | usuários e pacotes | 2 |
| Analista de campanhas | Acme Brasil | <papel de edição e publicação, com o nome da conta> | Journey Builder: ativar | monta e publica jornadas | 4 |

## Pacotes instalados
| Pacote | Integração | Unidades | Escopos | Dono | Segredo em |
| --- | --- | --- | --- | --- | --- |
| Esteira teste | servidor a servidor | Acme Teste | Data Extensions: Read, Write; Journeys: Read, Write | consultor | GitHub Environment acme-mc-teste |

## Configurações de segurança
| Item | Recomendado | Como fica | Dono |
| --- | --- | --- | --- |
| SSO ou verificação em duas etapas | obrigatório para todos | ... | TI do cliente |
| Tempo de sessão | ... | ... | ... |
| Restrição de login por IP | ... | ... | ... |
| Saída de usuários | desativar no dia do desligamento | ... | ... |
| Usuários de FTP | um por integração | ... | ... |
| Trilha de auditoria | revisão periódica | ... | ... |
```

Regras do desenho (o validador confere as que estão marcadas com ✔):

| Regra | De onde vem |
| --- | --- |
| ✔ As quatro seções, com as colunas acima e nenhuma célula vazia | esteira |
| ✔ Pelo menos uma unidade **sem dado real** (a unidade de teste da versão 2) | `marketing-cloud-doutrina`, "O que vem depois" |
| ✔ Login individual: nenhuma função "compartilhada", "genérica" ou "todos os usuários" | `mc-arquitetura-da-conta` |
| ✔ Toda unidade da matriz está em "Unidades de negócio" (ou é `todas`) | esteira |
| ✔ Papel de administrador com no máximo **2** pessoas | régua da esteira, não da Salesforce |
| ✔ Pacote com integração servidor a servidor, web ou pública; **legado não fica** no desenho | documentação: legado não tem OAuth 2.0 |
| ✔ Escopos listados um a um, nunca "todos" | documentação: só o que a integração precisa |
| ✔ Segredo fora de planilha, e-mail, chat, documento, código ou repositório | documentação: guardar com segurança |
| ✔ Configurações com linha para SSO ou duas etapas, sessão, IP, saída de usuários, FTP e auditoria | esteira |
| Unidade de negócio por marca, país ou operação que precisa de remetente, dado ou acesso separado | `mc-arquitetura-da-conta` |
| Pacote servidor a servidor com acesso só às unidades que usa | documentação: ele pode agir em todas |
| A unidade principal (Enterprise) não é usada para envio do dia a dia | `mc-arquitetura-da-conta` |
| Nenhum e-mail ou nome de pessoa no documento: função e papel, nunca quem | guardrail #2 |

```bash
python3 scripts/mc_validar_pacote.py --acesso clients/<cliente>/mc-acesso.md
```

## Não conferido nesta revisão

Só na ajuda (help.salesforce.com, que não abriu): a lista de papéis padrão e o que cada um
permite, permissões por unidade de negócio, compartilhamento de DEs e pastas entre unidades,
SSO, verificação em duas etapas, restrição de IP, política de sessão e de senha, usuários de
FTP e chaves, Audit Trail e notificações de segurança. Por isso a coluna "Recomendado" das
configurações vem da revisão da conta e do cliente, não de número da documentação, e o nome
de cada papel é o que a conta mostra na tela. Quem aplica confere na ajuda antes.

## Antes de fechar

- [ ] O desenho parte do `mc-assessment.md` e cada achado de acesso tem a linha que o corrige.
- [ ] Existe a unidade de teste, sem dado real, com o pacote da esteira só nela.
- [ ] Cada pacote tem um dono, escopo mínimo, unidades restritas e segredo guardado.
- [ ] O validador passa sem erro.
- [ ] O cliente aprovou (linha "Aprovado por"), e quem aplica e quando está escrito.
