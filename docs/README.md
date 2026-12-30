# Documentação — Madiba Gift Catalog

> Pasta **canônica e sempre atualizada**. É a **fonte de verdade** do projeto.
> Em qualquer sessão/janela nova, **comece por aqui.**

> **Status:** v1.0 e **v1.1 encerradas** (v1.1 no ar → <https://madiba-garden.vercel.app>); desenvolvimento ativo na **[v1.2](escopo-v1.2.md)** — migração para Next.js + SEO ([ADR-0009](adr/0009-migracao-nextjs.md)). Deploy de produção a partir da branch `production` (ver [branches-e-deploy.md](branches-e-deploy.md)).

## Índice

| Doc | O que é |
|---|---|
| [como-trabalhamos.md](como-trabalhamos.md) | Papel do Claude + dinâmica de trabalho (Grill Me, PT-BR, economia de contexto, governança). **Leia antes de pedir código.** |
| [trello-padrao.md](trello-padrao.md) | Padrão de card do Trello (tipos, estrutura da descrição, checklist de aceite). Formato do card; o processo é dono do `como-trabalhamos.md`. Inclui o card ❓ DECISÃO e o card de entrega. |
| [entregas/0000-molde.md](entregas/0000-molde.md) | Molde do plano de entrega da `/entrega`: até 10 itens em ondas paralelas, um PR só. Cada plano novo é um arquivo numerado nesta pasta. |
| [escopo-v1.md](escopo-v1.md) | Escopo fechado do v1, spec do helper do WhatsApp, e o que fica pro v1.1+. **v1.0 encerrada.** |
| [escopo-v1.1.md](escopo-v1.1.md) | Escopo da **v1.1**: release de feedback + polimento (sem major feature fixa), backlog herdado e o que já entrou. **Encerrada em 2026-08-25.** |
| [escopo-v1.2.md](escopo-v1.2.md) | Escopo da **v1.2** (ativa): migração CRA → Next.js + SEO. Critérios de aceite, janela de convivência com a v1.1 em produção e roadmap declarado v1.3–v1.5. |
| [testes-e2e.md](testes-e2e.md) | **Testes de ponta a ponta (Playwright)**: como rodar, as camadas, as variáveis, o que a suíte não cobre e onde ver o relatório no GitHub. |
| [aparelhos-suportados.md](aparelhos-suportados.md) | Lista canônica de aparelhos/viewports que todo CSS deve suportar (mobile prioridade máxima). **Base do responsivo.** |
| [branches-e-deploy.md](branches-e-deploy.md) | Estratégia de branches (feature → main → production) e a regra: **produção só com permissão humana** + branch de integração `next` durante a v1.2. |
| [meta-pixel.md](meta-pixel.md) | Rastreamento via Meta Pixel: configuração (`REACT_APP_FB_PIXEL_ID`), consentimento (LGPD), eventos × ações e como validar. |
| [google-ads.md](google-ads.md) | Conversões no Google Ads: configuração (`REACT_APP_GADS_SEND_TO`), consentimento (LGPD), o que conta como conversão e como criar a ação no painel. |
| [seo.md](seo.md) | **Plano de SEO do site**: diagnóstico medido (2026-08-27), inventário do que já foi decidido/feito na `main`, e as tarefas com estado (Trilha A no CRA + Trilha B/migração). |
| [google-canais.md](google-canais.md) | **Manual não-técnico** da presença no Google (Perfil da Empresa, mapa, avaliações): tarefas passo a passo para quem cuida da loja, sem código. |
| [achados-pre-migracao.md](achados-pre-migracao.md) | **Achados de código (F1–F10)** levantados no desenho dos E2E da v1.2: pré-requisitos do smoke set, superfície morta, falsos positivos verificados e as decisões de execução da fase. |
| [adr/0000-template.md](adr/0000-template.md) | Modelo de ADR, com o gate de 3 SIM e a convenção para mudar um ADR já aceito. |
| [adr/0001-filtros-na-url.md](adr/0001-filtros-na-url.md) | Filtros como estado de navegação na URL. |
| [adr/0002-estado-e-persistencia-do-carrinho.md](adr/0002-estado-e-persistencia-do-carrinho.md) | Carrinho: Context+reducer; `sessionStorage`; `localStorage` opt-in p/ dados do cliente. |
| [adr/0003-rastreamento-meta-pixel.md](adr/0003-rastreamento-meta-pixel.md) | Meta Pixel: browser-only (sem CAPI), consentimento opt-in, funil completo de eventos. |
| [adr/0004-navegacao-entre-itens-no-dialogo.md](adr/0004-navegacao-entre-itens-no-dialogo.md) | Diálogo de item navega a lista filtrada (swipe/setas); `?item=` na URL via `replaceState`. |
| [adr/0005-variantes-de-produto.md](adr/0005-variantes-de-produto.md) | Variantes de produto (preço/imagem/chocolates por opção); escolha no diálogo; helper `basePrice`. |
| [adr/0006-promocoes-por-tempo-limitado.md](adr/0006-promocoes-por-tempo-limitado.md) | Promoções por tempo limitado: `promo` com preço absoluto + `expiresAt` ISO; entra pelo `basePrice`; selo substitui o "Popular". |
| [adr/0007-carregamento-de-imagens.md](adr/0007-carregamento-de-imagens.md) | Carregamento de imagens: `loading="lazy"` nativo como baseline (já em uso); sem lib nova; crescimento via segmentação por categoria quando pesar. |
| [adr/0008-conversoes-google-ads.md](adr/0008-conversoes-google-ads.md) | Google Ads: gtag direto (sem GTM), **uma só** conversão (envio do carrinho pelo WhatsApp), banner único e sem Consent Mode. |
| [adr/0009-migracao-nextjs.md](adr/0009-migracao-nextjs.md) | **Migração para Next.js (App Router)**: SSG + rotas de produto indexáveis, diálogo como intercepting route (`overlayHistory.ts` deletado), `next/image`, metadata dinâmica. **Revisa ADR-0001, 0004, 0006 e 0007.** |
| [matriz-mental.md](matriz-mental.md) | Trilha de estudo — tópicos marcados para pesquisar depois. |

## Ferramentas do Claude Code e do GitHub

| Arquivo | O que é |
|---|---|
| [`/entrega`](../.claude/skills/entrega/SKILL.md) | Skill que executa um plano de `entregas/` de ponta a ponta. O portão é o merge. |
| [`revisor-entrega`](../.claude/agents/revisor-entrega.md) | Agente em Opus, só leitura, que revisa a entrega inteira antes do PR. |
| [`/revisar-doc`](../.claude/skills/revisar-doc/SKILL.md) | Skill de revisão fria de um ADR, SPEC ou doc de processo, sob demanda. |
| [`revisor-artefato`](../.claude/agents/revisor-artefato.md) | Agente em Opus, só leitura, que julga o documento para a `/revisar-doc`. |
| [`pull_request_template.md`](../.github/pull_request_template.md) | Modelo do corpo do PR. |

## Convenções

- Toda decisão de arquitetura nova → um **ADR numerado** em `adr/`, a partir do
  [modelo](adr/0000-template.md).
- Este índice é **mantido atualizado** sempre que um doc é criado ou muda de propósito.
- Ao abrir uma versão nova, atualize a linha de **Status** e a marca **(ativa)** do índice neste arquivo, e o escopo atual apontado no [`CLAUDE.md`](../CLAUDE.md).
- **Toda mudança nasce numa branch** (`feat/…`, `fix/…`, `docs/…`) → PR para `main`.
  - **Durante a migração da v1.2**, o alvo do PR muda: os **itens 3–13 do escopo** fazem PR
    para a branch de integração `next`, e não para `main` — `main` precisa continuar sendo a
    base CRA para que o hotfix da v1.1 tenha por onde passar até `production`. Hotfix e todo
    o trabalho pré-scaffold seguem indo para `main`. Ver
    [branches-e-deploy.md](branches-e-deploy.md#branch-de-integração-durante-a-migração-v12).
- **`production` só com permissão humana explícita** (ver [branches-e-deploy.md](branches-e-deploy.md)).
