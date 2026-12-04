---
name: mc-contact-builder
description: Como desenhar o modelo de contatos do Marketing Cloud para uma demanda — Contact Key, grupo de atributos, relações entre Data Extensions e com o contato (campo e cardinalidade), DEs sincronizadas do Sales Cloud e a exclusão de contato pela LGPD — no formato mc/contact-builder/modelo.json que o validador confere. Use quando a demanda tem jornada, divisão por dado, DE de público ligada a outras DEs, ou pede exclusão de contato.
---

# Contact Builder

Leia antes `.claude/skills/marketing-cloud-doutrina/SKILL.md` e `mc-modelo-de-dados` (cada DE
por si). Esta skill trata de como as DEs se ligam ao **contato** e entre si, que é o que a
jornada e a divisão por dado enxergam. Na versão 1, quem cria as relações no Contact Builder
é uma pessoa, a partir do `modelo.json`.

Fontes lidas em 2026-11-28 (developer.salesforce.com):
- `PATCH /contacts/v1/contacts`
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/references/mc_rest_contacts/updateContacts.html)
- `POST /contacts/v1/contacts/actions/delete?type=keys`
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/references/mc_rest_contacts/DeleteByContactKeys.html)
- `POST /contacts/v1/contacts/actions/restrict?type=keys`
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/references/mc_rest_contacts/restrict-contact-key.html)
- `GET /contacts/v1/schemas/{schemaId}/attributeGroups`
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/references/mc_rest_contacts/retrieveAttributeGroups.html)
- "Get Started with the Journey Specification"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/getting-started-spec.html)

## O que a documentação diz

- **O Contact Key é o endereço principal do contato.** O contato se atualiza pelo Contact Key
  (ou pelo Id interno), e os dados entram por **grupo de atributos** (*attribute group*):
  cada grupo junta atributos, que o modelo de contatos organiza por esquema.
- **A entrada da jornada usa o modelo de contatos** para decidir quem entra (página da
  Journey Specification). DE de entrada sem relação com o contato não serve à jornada nem à
  divisão por dado.
- **Excluir contato apaga em toda a conta** (todas as unidades de negócio, e-mail, SMS, push,
  listas, públicos, jornadas e análises do Einstein), por fila assíncrona que atende um
  pedido por vez e pode levar horas. O contato fica **suprimido** por um número de dias
  configurável antes da remoção definitiva. Existe também a **restrição de processamento**
  por Contact Key, que suspende o uso sem apagar.
- A atualização pela API que falha devolve `200 OK` com `operationStatus` FAIL: quem
  integrar na versão 2 lê o corpo, não só o código.

## Decisões que o modelo traz

1. **Contact Key.** O mesmo que o Subscriber Key da conta (skill `mc-modelo-de-dados`): o Id
   de 18 caracteres do Contato ou do Lead quando há Marketing Cloud Connect. Nunca o e-mail.
   A regra da conta vem da revisão `mc-arquitetura-da-conta`; sem ela, é premissa.
2. **Grupo de atributos** da demanda (ou o existente que ela estende), com nome no padrão
   `<Cliente>_<Área>`.
3. **Relações**: para cada DE, por qual campo ela se liga ao Contact Key ou a outra DE, e a
   cardinalidade (1:1, 1:N, N:1). Pedido é 1:N do contato; perfil é 1:1.
4. **DEs sincronizadas** do Sales Cloud entram pelo nome, nunca criadas pelo pacote (skill
   `mc-preparar-sales-cloud`).
5. **Exclusão de contato** (LGPD, direito de eliminação): quem pede, quem executa (sempre uma
   pessoa, nunca o agente), o tempo de supressão configurado na conta, e o que acontece no
   Sales Cloud ao mesmo tempo. A exclusão é da conta inteira: o README avisa que não tem
   volta.

## Formato no pacote (`mc/contact-builder/modelo.json`)

```json
{
  "chave_de_contato": "Id de 18 caracteres do Contato ou do Lead do Sales Cloud",
  "grupo_de_atributos": "Acme_MKT",
  "relacoes": [
    {"de": "Acme_MKT_ReativacaoClientes", "campo": "ContactId", "com": "Contact Key", "cardinalidade": "1:1"},
    {"de": "Acme_Pedidos", "campo": "ContactId", "com": {"de": "Acme_MKT_ReativacaoClientes", "campo": "ContactId"}, "cardinalidade": "N:1"}
  ],
  "fontes": {"Acme_Pedidos": "exportação do cliente de 2026-11-20 (DE já existente)"}
}
```

O validador confere:

- `chave_de_contato` e `grupo_de_atributos` preenchidos;
- cada relação com `cardinalidade` 1:1, 1:N ou N:1, e `com` igual a `"Contact Key"` ou a outra
  DE e campo;
- cada lado da relação é uma DE do pacote, com o campo entre os campos dela, ou está em
  `fontes` (DE que já existe na conta, com a origem da informação);
- **toda DE enviável do pacote tem relação com o Contact Key**;
- o arquivo existe quando uma jornada do pacote entra por uma DE do pacote.

## Não conferido nesta revisão

Só na ajuda (help.salesforce.com, que não abriu): a tela do Data Designer, populações,
limites de relações por grupo, o comportamento de "All Contacts" na contagem de contatos e a
configuração de dias de supressão. Use o que a ajuda disser quando ela abrir; até lá, o
`modelo.json` é a especificação e quem implanta confirma na tela.

## Antes de fechar

- [ ] O Contact Key é o da conta, igual em todas as DEs enviáveis.
- [ ] Toda DE enviável e toda DE que a jornada ou a divisão lê está ligada ao contato, direta
      ou por outra DE, com a cardinalidade certa.
- [ ] DE que já existe na conta está em `fontes`, com a origem.
- [ ] Se a demanda toca exclusão de contato: quem pede, quem executa e o aviso de que apaga
      da conta inteira estão no README.
