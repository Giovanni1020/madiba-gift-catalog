# CLAUDE.md — Madiba Gift Catalog

O contexto, as decisões e a governança deste projeto vivem em **`docs/`** (fonte de verdade).
Este arquivo é só o **ponto de entrada** — não duplica conteúdo, para nunca sair de sincronia.

## Ao iniciar qualquer sessão neste repo

1. Leia **`docs/README.md`** — índice de toda a documentação.
2. Atue conforme **`docs/como-trabalhamos.md`** — papel, dinâmica "Grill Me", PT-BR,
   economia de contexto e regras de governança.
3. Decisões de arquitetura: **`docs/adr/`**. Escopo atual do produto: **`docs/escopo-v1.2.md`**.

Toda decisão de arquitetura nova vira um ADR numerado em `docs/adr/`, e o índice
`docs/README.md` é mantido atualizado.

O `como-trabalhamos.md` entra no contexto de toda sessão por este import:

@docs/como-trabalhamos.md

## Entregas (`/entrega`)

Tarefa que se quebra em partes independentes pode virar um plano em `docs/entregas/` (molde:
`docs/entregas/0000-molde.md`) e rodar com `/entrega <plano>`: um subagent por item, em ondas
paralelas, revisão final em Opus e um PR só. O merge é sempre de uma pessoa.

⚠️ `worktree.baseRef: "head"` no `.claude/settings.json` faz **toda** worktree criada pelo Claude
Code neste repo, não só as da `/entrega`, nascer da **branch atual**, e não da `main` remota. Para
começar um trabalho novo numa worktree, esteja antes na `main` atualizada.
