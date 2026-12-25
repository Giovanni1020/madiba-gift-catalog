# ADR-NNNN — Título curto da decisão

<!--
Modelo de ADR deste repositório. Copie para `NNNN-titulo-em-kebab-case.md` com o próximo número
livre, apague estes comentários, preencha e indexe em `docs/README.md`. Vale para ADR novo: os
anteriores a este modelo ficam como estão.

Antes de escrever, o gate de 3 SIM. Um ADR só existe se as três respostas forem SIM:
  1. Há escolha consciente entre 2 ou mais alternativas REAIS (não palha)?
  2. A decisão muda a estrutura do projeto (dados, fronteiras, fluxo, stack)?
  3. O motivo não é óbvio para quem chegar depois?
Se alguma for NÃO, não é ADR: é convenção de processo (doc em `docs/`) ou detalhe de código.

Como mudar um ADR já aceito: o texto original fica como foi mergeado, e a mudança entra como adendo
datado no fim do próprio ADR (`## Adendo — AAAA-MM-DD: <assunto>`), dizendo qual `Dn` ela ajusta e
por quê. Quando quem muda é outro ADR, o Status do antigo ganha "revisado em", com o link, e o novo
declara "Revisa" no cabeçalho.
-->

- **Status:** Proposto | Aceito — AAAA-MM-DD · **revisado em AAAA-MM-DD** por [ADR-NNNN](NNNN-....md)
  _(o "revisado em" só entra quando outro ADR muda este)_
- **Contexto do projeto:** em que fase o projeto está (versão, stack) e de quais ADRs ou docs esta
  decisão depende.
- **Revisa:** _(só quando este ADR muda outro já aceito)_ [ADR-NNNN](NNNN-....md), ou só o item `Dn`
  dele.

## Contexto

O problema, as forças em jogo e as restrições reais (do negócio, da equipe, do prazo).

**As alternativas consideradas, e por que cada uma perdeu.** Pelo menos duas reais. Se só existe
um caminho possível, não é ADR.

## Decisão

**D1 — Afirmação curta da decisão.** Explicação e razão. Uma decisão por item, numerada, para
poder ser citada de outro doc como "ADR-NNNN D1".

**D2 — ...**

## Consequências

- O que fica mais fácil e o que fica mais difícil por causa desta decisão.
- O que fica **em aberto** de propósito, e onde isso está registrado (escopo da versão ou card).
- Quais outros ADRs ou docs esta decisão afeta, com link.
