---
name: revisar-doc
description: Passe frio e independente sobre um ADR, SPEC ou doc de processo recém-escrito ou alterado. Monta o briefing disciplinado, invoca o agente revisor-artefato (Opus, contexto limpo, read-only) e mostra o laudo. On-demand, passe único, sem loop. Use quando o usuário pedir uma revisão fria de um documento ("revisa esse ADR", "/revisar-doc docs/adr/0009-migracao-nextjs.md").
argument-hint: "Caminho do doc (ou arquivo + branch). Vazio = o doc alterado nesta sessão"
disable-model-invocation: true
---

# /revisar-doc $ARGUMENTS: o maestro do passe frio

Você orquestra a revisão fria de um documento. O **julgamento** é do agente
[`revisor-artefato`](../../agents/revisor-artefato.md) (Opus, contexto limpo, read-only); você
**não** decide o que é bloqueante. Seu trabalho: montar o briefing disciplinado, invocar o agente
**uma vez** e apresentar o laudo. Sem loop, sem correção automática.

`$ARGUMENTS` = o caminho do doc a revisar (ou o arquivo + a branch). Vazio = o doc criado ou
alterado nesta sessão. Se a sessão alterou **mais de um** doc, não escolha por conta: liste os
candidatos e **pergunte qual**. O passe é um doc por invocação: juntar dois dilui o escopo e o
veredito deixa de dizer a qual doc ele se aplica.

## Onde roda

- **Avulso:** invocado direto sobre um doc, quando alguém quer um passe frio.
- **Sugerido, nunca automático:** quando uma sessão cria ou altera um ADR, uma SPEC ou um doc de
  processo em `docs/`, ela pode **oferecer** o `/revisar-doc` antes do PR. Quem decide é a pessoa.
  O custo de Opus só existe quando ela aceita.

Não dispara sozinho. O valor é o passe raro no doc que sustenta decisão, não um pedágio em todo
doc.

## 0. Fixar a raiz: o doc e o código têm que ser da mesma versão

O revisor confere o doc contra o código **da mesma versão**. Nunca contra outra branch. Na v1.2 isso
pesa mais: `main` é a base CRA e `next` é a base Next.js, e o mesmo doc pode estar certo numa e
errado na outra.

- **O doc está no checkout atual** (sessão que acabou de escrever, ou branch já em check-out): a
  raiz é a pasta do repositório. Siga para o passo 1.
- **O doc está em outra branch:** não troque o checkout de ninguém. Crie um worktree só de leitura
  para a revisão e use-o como raiz:

  ```sh
  git fetch origin
  git worktree add .claude/worktrees/revisao-<branch> origin/<branch>
  ```

  `.claude/worktrees/` não é versionado. **Remova o worktree no fim** (passo 3), com
  `git worktree remove .claude/worktrees/revisao-<branch>`.
- **Working tree sujo com mudança que não é do doc:** diga isso no briefing (campo "fatos de
  apoio"), para o revisor saber que o código local pode não ser o da branch.

## 1. Montar o briefing disciplinado

Passe ao agente **só estes campos, crus**, nada composto ou resumido por você:

- **A raiz:** declare **uma vez** o diretório-raiz de onde ler doc e código, e passe todo o resto
  **relativo a ela**. Se houver mais de um clone ou worktree na máquina, diga explicitamente qual
  **não** usar. Path absoluto repetido campo a campo faz o agente abrir o clone errado.
- **O doc:** o **caminho** relativo à raiz. O ponteiro, não o conteúdo colado.
- **O tipo:** ADR / SPEC / processo (governança) / outro.
- **A natureza:** _descritivo_ (documenta comportamento que já existe no código) ou _prescritivo_
  (decide ou especifica comportamento ainda não codado). Um doc pode misturar os dois: diga quais
  partes. Ex.: enquanto a base Next não está na raiz, as decisões do
  `docs/adr/0009-migracao-nextjs.md` são prescritivas, e o que ele conta sobre o app atual é
  descritivo. Isso diz ao agente o que ele pode checar contra o código.
- **O contrato:** o texto cru do card do Trello que pediu o doc (o agente não acessa o Trello:
  grave a descrição num arquivo temporário fora do repositório e passe o path) e o escopo da versão,
  se o card citar. Sem card, diga de onde veio o pedido (ex.: "item 7 do
  `docs/escopo-v1.2.md`").
- **O escopo:** quais afirmações são novas ou alteradas. **É pré-condição:** o agente é
  read-only (`Read, Grep, Glob`, **sem `Bash`**) e não tem como levantar isso sozinho. Sem escopo,
  não invoque o agente.
  - Arquivo novo (untracked) → "doc inteiro".
  - Arquivo modificado, ou reinvocação após correção → os **hunks** do `git diff`, crus, não
    resumidos.
  - A saída crua do `git diff` vai **sempre** num arquivo temporário **fora do repositório**, e o
    briefing passa o **path**: o agente o lê com `Read`. São os mesmos bytes, então continua
    passando no teste da linha, e não há limiar de tamanho para errar.
  - O agente lê o doc inteiro de todo jeito; o escopo só limita a verificação contra código, que é
    o que custa.
- **Fatos de apoio:** saída crua de `ls docs/adr/`, o path do modelo do tipo (para ADR,
  `docs/adr/0000-template.md`) e `git diff --name-only` da branch. **Também pré-condição**, pela
  mesma razão: sem eles, não invoque o agente. Adianta round-trip que o agente **não** teria como
  pagar sozinho.

**Branch com vários docs:** o padrão é revisar o **doc que sustenta a decisão** (o ADR ou a SPEC) e
1 ou 2 docs que ele governa, não o PR inteiro. O resto fica fora do escopo do briefing, e o laudo o
declara como não auditado. Se a pessoa pedir o PR inteiro, avise o custo (cada doc é uma rodada de
Opus) e siga. A alavanca de custo é escopo menor, não prompt mais magro.

⚠️ **NÃO passe o raciocínio da sessão que escreveu o doc** ("decidi X porque Y"), **nem um resumo
do doc composto por você.** Se você roda na mesma sessão que escreveu, qualquer coisa que você
redija carrega o viés do autor e transforma a independência do subagente em teatro. Só ponteiros e
saída crua de comando.

**O teste da linha:** o agente obteria **exatamente esses bytes** rodando o comando ele mesmo?
Sim → passe (você só poupou o round-trip). Não → não passe. Por isso a lista inteira de
`ls docs/adr/` é livre, mas **escolher quais ADRs são relevantes** já é julgamento seu e volta a
contaminar. Lista crua sim, curadoria não.

## 2. Invocar o revisor-artefato

Invoque o agente `revisor-artefato` com o briefing da seção 1. Ele devolve o laudo
(`VEREDITO: OK | BLOQUEADO` + afirmações conferidas + bloqueantes + sugestões + ponto cego). Você
**não** reinterpreta a classificação dele.

## 3. Apresentar o laudo

- **Triagem pós-laudo (anotar, nunca reclassificar):** antes de apresentar, confira cada bloqueante
  contra o que o autor **já publicou**: card, corpo do PR, dependência declarada ali. Achado que o
  autor já declarou como intencional (ex.: link que só resolve depois do merge de outro PR
  anunciado como pré-requisito) sai com a anotação "já declarado pelo autor em <lugar>", **ao lado**
  da classificação do juiz, que fica intacta. Isso existe porque o briefing magro (correto) esconde
  do juiz o que o autor publicou; a correção é na saída, não engordando o briefing.
- Mostre o laudo: bloqueantes (com a evidência e a anotação da triagem, quando houver), sugestões
  (com severidade) e o ponto cego, se houver.
- **Ofereça persistir o laudo**, porque ele morre no transcript se ninguém salvar:
  - comentário no card do Trello ou no PR, **com confirmação antes de postar**. O PR é público;
  - e/ou um arquivo local `.claude/laudo-YYYY-MM-DD-<alvo>-<sha>.local.md` (ignorado pelo git). O
    SHA vai no nome porque o laudo vale para **aquela** versão do doc. É o `git hash-object <doc>`
    curto, e serve como **impressão digital**, não como objeto recuperável: sem `-w` o blob não
    entra no banco de objetos, então `git cat-file` nele falha. Ele responde "o doc mudou desde o
    laudo?", não "me devolva o doc que foi julgado". Para ter as duas coisas, comite o doc antes de
    revisar e use o SHA do commit.
  - **Nunca** em `docs/`: laudo é veredito datado, não verdade do projeto.
- Se criou worktree no passo 0, **remova** agora.
- **Você não corrige nada sozinho e não reroda.** A pessoa decide:
  - `VEREDITO: OK` → segue.
  - `VEREDITO: BLOQUEADO` → a pessoa decide corrigir ou não. Se corrigir e quiser reconferir,
    **reinvoca o `/revisar-doc`**: passe novo e independente. Não há loop automático.

## Princípios (por que é assim)

- **Juiz ≠ maestro.** O `revisor-artefato` classifica; você só monta o briefing, invoca e
  apresenta. A independência do juiz mora no contexto limpo do subagente, e um briefing que vaza o
  racional do autor destrói isso. A triagem pós-laudo não fura a regra: acontece **depois** do
  julgamento, anota fato publicado e não toca no veredito.
- **Passe único, não loop.** Correção de doc costuma sair numa tentativa só. Se precisar
  reconferir, é uma reinvocação manual.
- **Priorizar não é afrouxar, e compra latência, não token.** A meta de ~8 afirmações e o orçamento
  de leitura do agente existem porque varredura exaustiva é round-trip serial, e afirmação que não
  pode virar bloqueante não paga o grep que a confirmaria. O que fica de fora é **declarado** no
  laudo (contagem de não auditadas), não escondido. **Não troque o modelo do agente e não persiga
  token afinando o prompt:** modelo mais fraco compensa com round-trip, e round-trip é o que custa.
  Se o custo incomoda, rode menos vezes e com escopo menor.
- **On-demand, não gate automático.** Rodar Opus em todo doc vira carimbo. O passe frio se paga no
  doc raro que sustenta decisão, e quem sabe qual é esse doc é a pessoa.
