---
name: mc-content-builder
description: Como organizar o conteúdo de uma demanda de Marketing Cloud no Content Builder — blocos reaproveitáveis (cabeçalho, rodapé com descadastro), chamada por chave, modelos com área de blocos, imagens, pastas, nomes e o formato mc/conteudo/blocos/ que o validador confere. Use ao criar ou alterar e-mail, bloco, modelo ou imagem numa demanda de Marketing Cloud.
---

# Content Builder

Leia antes `.claude/skills/marketing-cloud-doutrina/SKILL.md` e `mc-email` (o HTML de cada
e-mail). Esta skill trata do que fica **entre** os e-mails: o que se reaproveita, como se
chama e onde se guarda. Na versão 1 o agente não cria nada na conta: entrega os arquivos, e
quem implanta cria cada ativo no Content Builder com o nome e a chave do pacote.

Fontes lidas em 2026-11-28 (developer.salesforce.com):
- "Content Builder API"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/content-api)
- "List of Asset Types"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/base-asset-types)
- "Blocks" (https://developer.salesforce.com/docs/marketing/marketing-cloud/guide/blocks.html)
- "ContentBlockByKey()"
  (https://developer.salesforce.com/docs/marketing/marketing-cloud-ampscript/references/mc-ampscript-content/mc-ampscript-reference-content-block-by-key.html)

## Como o Content Builder guarda o conteúdo

- Tudo é **ativo** (*asset*), e ativos se encaixam: um e-mail (*message*) contém um modelo
  (*template*), que contém áreas (*slots*), que contêm **blocos** (*block*). Imagem, documento
  e código também são ativos, cada um com seu tipo.
- O bloco é o menor pedaço de conteúdo: tem conteúdo e aparência próprios e se salva e se
  carrega sozinho. Bloco só entra dentro de uma área.
- O modelo pode limitar cada área: quantidade mínima e máxima de blocos e quais tipos de
  bloco ela aceita (`minBlocks`, `maxBlocks`, `allowedBlocks`). É o jeito de o modelo obrigar
  o rodapé e impedir que alguém o tire.

## Reaproveitar, não copiar

Cabeçalho, rodapé e todo trecho que se repete viram **bloco**, chamado pela chave:

```html
%%=ContentBlockByKey("Acme_Rodape")=%%
```

- **O rodapé obrigatório (descadastro, `%%Member_Busname%%`, `%%Member_Addr%%`,
  `%%Member_City%%`) mora num bloco só**, usado por todos os e-mails do cliente. Corrigir o
  endereço ou o link de preferências passa a ser uma troca, não vinte.
- Chame pela **chave** (`ContentBlockByKey`), que o pacote define. O Id do bloco a conta gera
  ao criar, e o pacote não o conhece: o validador recusa `ContentBlockById`.
- Sem o bloco, por padrão a função **dá erro** e o e-mail não sai (`boolErrorOnMissingContentBlock`
  vale `true`). Para o rodapé, deixe assim: melhor não enviar que enviar sem descadastro. Para
  bloco opcional (um banner), passe `false` e um conteúdo de reserva, ou use o código de
  status (0 achou, -1 não achou) para mostrar outra coisa (página da `ContentBlockByKey`).
- Bloco com AMPscript segue a skill `mc-ampscript` e tem o seu `.casos.md` ao lado.

## Formato no pacote

```
mc/conteudo/
  <Email>.html                 # skill mc-email; chama os blocos pela chave
  blocos/<Chave>.html          # um bloco por arquivo; o nome do arquivo é a chave do bloco
  blocos/existentes.md         # blocos que já estão na conta e o e-mail usa
  modelos/<Nome>.html          # modelo, quando a demanda cria um
  imagens/<Nome>.md            # uma linha por imagem: arquivo, alt, largura, quem fornece
```

`blocos/existentes.md` é a tabela `| Chave | Fonte |`: a chave do bloco e de onde se sabe
que ele existe (exportação do cliente, anexo liberado, design). Sem fonte não entra: é a
regra de não inventar o que existe na conta.

## O que o validador confere

- Toda chave em `ContentBlockByKey("...")` ou `ContentBlockByName("...")` está em
  `conteudo/blocos/` ou em `conteudo/blocos/existentes.md`. Chave em variável (`@bloco`) não
  se confere: diga no `.casos.md` quais chaves ela pode ter.
- Nenhum `ContentBlockById`.
- O descadastro e o endereço do remetente valem se estiverem no e-mail **ou num bloco do
  pacote** que ele chama. Bloco que só existe na conta não conta: o validador não o lê. Traga
  o rodapé para o pacote (copiado da exportação) ou ponha o rodapé no e-mail.
- Em cada bloco: imagem com `alt`, AMPscript fechado, `RaiseError` com `true`, nenhum dado
  pessoal em URL e os casos de teste quando tem AMPscript.

## Pastas e nomes

- Uma pasta por cliente e área, e dentro dela `Emails`, `Blocos`, `Modelos` e `Imagens`. Nada
  na raiz do Content Builder.
- Nome do ativo como o da DE: `<Cliente>_<Área>_<Propósito>`. O nome do bloco é a chave dele.
- Versão de e-mail em uso não se edita: copie, altere e troque o envio (a mesma regra de
  "versão nova primeiro" da esteira). O README diz qual ativo sai e qual entra.

## Imagens

- Toda imagem tem `alt` e largura (skill `mc-email`); o e-mail faz sentido sem ela.
- O arquivo vem do cliente ou do design, com o direito de uso; o pacote lista em
  `imagens/<Nome>.md` e quem implanta sobe no Content Builder. Nada de imagem com pessoa ou
  documento real.

## Não conferido nesta revisão

Só na ajuda (help.salesforce.com, que não abriu): conteúdo dinâmico por regra na tela,
aprovações de conteúdo, compartilhamento de pastas entre unidades de negócio e limites de
tamanho de imagem. Quando a demanda depender disso, escreva como premissa para quem implanta
confirmar. Conteúdo que muda por pessoa se faz hoje em AMPscript dentro do bloco (skill
`mc-ampscript`), o que o validador e os casos de teste alcançam.

## Antes de fechar

- [ ] Rodapé, cabeçalho e trechos repetidos estão em blocos, chamados pela chave.
- [ ] Todo bloco chamado está em `blocos/` ou em `blocos/existentes.md`, com fonte.
- [ ] O rodapé obrigatório chega a todo e-mail pelo bloco ou pelo próprio HTML.
- [ ] Bloco opcional tem reserva; o rodapé não tem (sem ele, o envio para).
- [ ] Pastas, nomes e a troca de versão estão no README.
