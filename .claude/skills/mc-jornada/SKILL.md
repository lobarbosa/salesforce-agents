---
name: mc-jornada
description: Como especificar uma jornada do Journey Builder no pacote mc/ — fonte de entrada, reentrada, esperas, divisões, meta e critério de saída, num formato que uma pessoa monta na ferramenta e revisa antes de ativar. Use quando a demanda de Marketing Cloud pede comunicação em mais de um passo ou disparada por evento.
---

# Jornada

Leia antes `.claude/skills/marketing-cloud-doutrina/SKILL.md`. Na versão 1 a jornada é uma
**especificação**: quem monta e ativa no Journey Builder é uma pessoa. Ela entra no pacote
inativa, sempre.

## Decisões obrigatórias (`mc/jornadas/<Nome>.md`)

| Decisão | Opções | O que escrever |
| --- | --- | --- |
| Fonte de entrada | DE (agendada), Dado do Salesforce (via Marketing Cloud Connect, por evento de registro), Evento de API | qual, de que objeto ou DE, com que filtro |
| Reentrada | sem reentrada; a qualquer momento; só depois de sair | qual e por quê |
| Classificação de envio | comercial ou transacional | comercial respeita descadastro sempre |
| Esperas | duração ou até data/atributo | cada uma com o motivo |
| Divisões | por dado (decision split), por engajamento (abriu, clicou), aleatória | critério exato de cada ramo |
| Meta | o que conta como sucesso | campo e valor |
| Critério de saída | quando a pessoa sai antes do fim | campo e valor (ex.: comprou, descadastrou) |
| Avaliação de contato | quem entra de novo se o dado mudar | regra |

## Formato no pacote

```markdown
# Acme_MKT_Reativacao

**Estado:** inativa
**Fonte de entrada:** DE Acme_MKT_ReativacaoClientes, avaliada todo dia às 07:00
**Reentrada:** só depois de sair
**Classificação de envio:** comercial
**Meta:** pedido nos 30 dias seguintes à entrada
**Critério de saída:** descadastrou, ou fez pedido

(diagrama mermaid `flowchart LR` com cada atividade e cada ramo)

| Envio | Quando | E-mail |
| --- | --- | --- |
| 1 | na entrada | `conteudo/Reativacao1.html` |
| 2 | 3 dias depois, se não clicou | `conteudo/Reativacao2.html` |
```

O nome das atividades no diagrama é o nome que vai na ferramenta. O validador confere
`**Estado:** inativa`, as cinco linhas de decisão, o bloco mermaid, que todo
`conteudo/<arquivo>.html` citado existe no pacote e que existe a jornada estruturada ao lado.

## Jornada estruturada (`mc/jornadas/<Nome>.json`)

O `.md` é para gente ler; o `.json` é a mesma jornada atividade por atividade, para quem monta
não adivinhar e para o validador conferir o caminho. Ele segue a forma da **Journey
Specification**, o JSON com que o Journey Builder representa uma jornada: uma entrada, no
máximo uma meta, atividades com chave única, e saídas (*outcomes*) que apontam para a próxima
atividade; não há atividade de início nem de fim: a primeira é a que nenhuma outra aponta, e
a saída com próxima `null` tira a pessoa da jornada. Fonte: "Get Started with the Journey
Specification"
(https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/getting-started-spec.html,
lida em 2026-11-28). Os nomes de tipo abaixo são do pacote, não os da API: na versão 2 o
agente converte para o JSON da API.

```json
{
  "chave": "Acme_MKT_Reativacao",
  "nome": "Reativação de clientes",
  "entrada": {"tipo": "de", "de": "Acme_MKT_ReativacaoClientes", "agenda": "todo dia 07:00 (fuso da conta)", "filtro": "nenhum"},
  "reentrada": "só depois de sair",
  "meta": {"criterio": "pedido nos 30 dias seguintes à entrada", "sai_ao_atingir": true},
  "atividades": [
    {"chave": "email1", "tipo": "email", "conteudo": "conteudo/Reativacao1.html", "saidas": [{"proxima": "espera1"}]},
    {"chave": "espera1", "tipo": "espera", "duracao": "3 dias", "saidas": [{"proxima": "clicou"}]},
    {"chave": "clicou", "tipo": "divisao-engajamento", "email": "email1", "evento": "clique",
     "saidas": [{"rotulo": "sim", "proxima": null}, {"rotulo": "não", "proxima": "email2"}]},
    {"chave": "email2", "tipo": "email", "conteudo": "conteudo/Reativacao2.html", "saidas": [{"proxima": null}]}
  ]
}
```

| Tipo | Campos | Regra |
| --- | --- | --- |
| `email` | `conteudo` | o arquivo existe em `conteudo/`; uma saída |
| `espera` | `duracao` ("3 dias") ou `ate_atributo` (campo de data) | uma das duas |
| `divisao-dado` | em cada saída, `criterio` em campo e valor | um ramo `"criterio": "restante"` para quem não casa com nenhum |
| `divisao-engajamento` | `email` (a chave do envio medido), `evento` (abertura, clique, rejeição) | duas saídas (sim, não); o envio vem **antes** dela em todo caminho |
| `divisao-aleatoria` | em cada saída, `percentual` | somam 100 |
| `atualizar-de` | `de` (a DE gravada) | a DE está no pacote ou tem `fonte` |

O validador confere, além da tabela:

- `reentrada` é "sem reentrada", "a qualquer momento" ou "só depois de sair";
- `entrada.tipo` é `de`, `salesforce` ou `api`; com `de`, a DE está no pacote e é enviável, ou
  a entrada tem `fonte`;
- no máximo uma meta, com `criterio`;
- chaves únicas, toda `proxima` aponta para atividade da jornada ou é `null`, um início só,
  toda atividade alcançada a partir dele e **nenhum ciclo** (regra da esteira: jornada não
  volta para trás; repetição é reentrada);
- jornada que entra por DE do pacote tem a DE ligada ao Contact Key em
  `contact-builder/modelo.json` (skill `mc-contact-builder`): a entrada usa o modelo de
  contatos (mesma página da Journey Specification, sobre o evento de entrada).

## O que a documentação diz e muda o desenho

Lido em 2026-11-28 no developer.salesforce.com:

- **Meta não tira a pessoa na hora.** A meta é avaliada a cada 24 horas e na saída de cada
  espera ("Goals",
  https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/goals.html). Quem
  comprou só sai antes do envio seguinte se houver uma espera antes dele: desenhe a espera, e
  diga no `.md` o atraso de até um dia.
- **Divisão por dado decide com o valor no momento**, e o resultado entra na estatística da
  meta ("Multi Criteria Decision (DecisionSplit) Format",
  https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/decision-split.html).
  O campo do critério tem de estar no dado de entrada ou no modelo de contatos.
- **Versões.** A API publica e para uma versão específica da jornada (publicar versão, parar
  jornada, log de auditoria com cada criação, alteração, ativação e parada: "Journey Builder
  API Specification",
  https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/jb-api-specification.html).
  Na esteira vale a regra de sempre: jornada ativa não se edita; quem implanta cria a versão
  seguinte, publica e para a anterior, e o README diz o número de cada uma.
- **Envio único (single-send) não tem meta, versão nem agenda recorrente**, e tem uma
  atividade só ("Single-Send Journeys",
  https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/single-send-journeys.html).
  Campanha de um envio só, sem meta: especifique como envio único e diga isso no `.md`.
- Personalização com dado da entrada usa *data binding* (sintaxe Mustache) nos argumentos
  das atividades (glossário do Journey Builder,
  https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/glossary.html).

Não conferido (só na ajuda, que não abriu nesta revisão): os detalhes de cada fonte de entrada
na tela (agenda, filtro, avaliação de contato), o comportamento da reentrada entre versões, o
modo de teste e a Einstein Send Time Optimization. O que o `.md` disser sobre eles é premissa
para quem monta confirmar.

## Antes de fechar

- [ ] A entrada usa o segmento da skill `mc-segmentacao`, com consentimento e exclusões.
- [ ] Cada ramo de divisão tem critério que não se sobrepõe ao outro e um ramo "restante".
- [ ] Quem atinge a meta ou o critério de saída sai antes do envio seguinte.
- [ ] Esperas consideram fim de semana e o fuso da conta.
- [ ] O `.json` tem a mesma jornada do `.md`, atividade por atividade, e passa no validador.
- [ ] Quem atinge a meta tem uma espera antes do envio seguinte (a meta é avaliada a cada 24 h).
- [ ] Mudança em jornada que já está ativa sai como versão nova, com o número no README.

## Revisão antes de ativar (README)

1. Entrada testada com a massa fictícia numa DE de teste.
2. Cada ramo percorrido por um contato de teste.
3. Envio de teste de cada e-mail para a lista semente.
4. Quem ativa e quando, com aprovação registrada no card.
