# Escopo da v1.2 — Migração para Next.js + SEO

> **Tipo de release:** **infraestrutura**. Épica única — migrar o app de Create React App para
> Next.js e destravar SEO. **Nenhuma feature de negócio nova.**
> A régua da versão é **paridade**: o cliente não deve perceber diferença de comportamento,
> só de velocidade.

> **Predecessora:** [escopo-v1.1.md](escopo-v1.1.md) — encerrada em 2026-08-25.
> **Decisão de arquitetura:** [ADR-0009](adr/0009-migracao-nextjs.md).

## Status

- **Aberta em:** 2026-08-25.
- **Base:** v1.1 em produção — <https://madiba-garden.vercel.app>.
- **Backlog vivo:** board [Madiba Gift Catalog](https://trello.com/b/BAJGQ2Xg/madiba-gift-catalog).

## Por que esta versão existe

O objetivo é **busca orgânica e qualidade dos anúncios no Google** — não "modernizar o stack".
Três defeitos estruturais bloqueiam isso e nenhum se resolve dentro do CRA: a página é HTML
vazio, o produto não tem URL própria, e o preview de link no WhatsApp é único e genérico.
O diagnóstico completo está no [ADR-0009](adr/0009-migracao-nextjs.md).

Sair do CRA descontinuado e preparar terreno para v1.3–v1.5 são **consequências bem-vindas**,
não a justificativa.

## Princípio da versão

**Paridade primeiro, otimização depois.** A migração acontece em duas etapas dentro da mesma
versão:

1. **Lift-and-shift** — o app roda em Next com tudo `"use client"`, comportamento idêntico,
   build verde, E2E verdes. Nada de SEO ainda.
2. **Refinamento** — Server/Client split, `next/image`, rotas de produto, metadata dinâmica,
   intercepting routes, JSON-LD, sitemap.

Misturar as duas etapas é o jeito garantido de não saber o que quebrou.

**Se uma funcionalidade não existe hoje, não entra na v1.2** — a única exceção é o que o SEO
exige (rotas de produto, metadata, sitemap, JSON-LD).

## Escopo fechado

| # | Item | Referência |
|---|---|---|
| 1 | **Smoke set E2E (Playwright, 5 fluxos) escrito contra o app CRA atual** — contrato de aceite da migração. *Recorte fechado em 2026-08-27: só os fluxos que quebram venda — ver [seo.md](seo.md), B1. Tem **pré-requisitos de código** (âncoras de seletor + build de teste) levantados em [achados-pre-migracao.md](achados-pre-migracao.md) — não é acionável sem eles.* | ADR-0009, Notas |
| 2 | **Baseline de métricas** — Lighthouse/PageSpeed em produção + Search Console, antes de tocar em código | ADR-0009, Notas |
| 2a | Campo `slug` único e estável em **todos** os produtos, com teste. **PR para `main`, antes do item 3** | D4; adendo 3, A |
| 2b | Data da promoção lida **num ponto só**, no navegador, e usada por quem mostra e por quem cobra. **PR para `main`, antes do item 3** | D8; adendo 3, B |
| 3 | **Só começa com 2a e 2b em `main`.** Scaffold Next.js App Router; `react-scripts` → Next; `react-scripts test` → Vitest. **Cria a branch `next`**; conferir preset/output dir na Vercel antes | D1 |
| 4 | Lift-and-shift: `src/` movido, `app/layout.tsx` com a metadata do `index.html`, paridade total. Inclui o `PUBLIC_URL` do [`Header.tsx`](../src/components/Header.tsx) e a **regra de hidratação** do adendo 2 (D) | D1, D2 |
| 5 | `useFilter` → `useSearchParams` sob `<Suspense>`, mantendo a query canônica em PT-BR | D9 |
| 6 | Rota `/produto/[slug]` SSG, com o `slug` do item 2a; **301 de `?item=<id>`**. Acesso direto **abre o produto em modo página** (adendo 2, A); setas/swipe navegam a lista da query; o **X leva ao catálogo** com a categoria, a ordem e a busca da query (adendo 5, A) | D3, D4 |
| 7 | **Rotas de categoria** (`/buques`, `/buques-cetim`, `/cestas`, `/doces`, `/diversos` — adendo 3, C) SSG; chips da `FilterBar` viram `<Link>`; **301 de `?categoria=<x>`** (só na home). `categoria` viaja na query **só nas URLs de produto e de carrinho** (adendo 2, B; adendo 5, B) | D10 |
| 8 | **Diálogo, carrinho e checkout viram rotas** (intercepting routes); `overlayHistory.ts` **deletado** — conforme o **mapa de transições** e as **4 verificações** do adendo 2 (C); acesso direto a `/carrinho` = catálogo com o drawer aberto, com os filtros na query (adendo 5, B); `/checkout` sempre sem filtro na URL (adendo 5, C); define o comportamento de `/checkout` direto (escolha do executor, registrada no PR) | D5 |
| 9 | `next/image` em toda mídia; revisão do CSS de imagem | D7 |
| 10 | `generateMetadata()` por produto (**OG com a foto do produto**), `sitemap.ts` só com canônicas, `robots.ts`, JSON-LD `Product` + `LocalBusiness`; produtos com variantes usam **`AggregateOffer`** (adendo 2, F); preço sempre **cheio**, sem promoção (adendo 3, B) | D8, D10 |
| 11 | Env `REACT_APP_*` → `NEXT_PUBLIC_*` (local + Vercel Production/Preview) — as **duas famílias coexistem** na Vercel durante a janela; nenhuma é removida antes do fechamento | ADR-0009, Notas |
| 12 | `vercel.json` (cache de `/vids/`) → `headers()` no `next.config` (o `vercel.json` pode permanecer só com `framework`) | ADR-0009, Notas |
| 13 | QA nos aparelhos de [aparelhos-suportados.md](aparelhos-suportados.md) | ADR-0009, Notas |

**Confirmado em 2026-08-25:** as rotas de categoria entram (D10) e o lightbox mantém a
integração com o "voltar" (D6). Nenhuma pergunta do [ADR-0009](adr/0009-migracao-nextjs.md)
segue em aberto.

## Critérios de aceite

A versão só é promovível quando **todos** passam:

- [ ] Os 5 fluxos do smoke set (item 1) passam **nas duas bases** com o **mesmo roteiro**
      (`roteiro/`) e o **contrato de URL de cada base** (`contrato/urls.ts`); as asserções
      `@expira-na-migracao` têm a **versão Next escrita antes do scaffold**.
- [ ] Acesso direto a `/produto/<slug>` mostra **o produto aberto** (modo página) e o **X**
      leva ao catálogo; `view-source:` dessa página **NÃO** contém a grade do catálogo.
- [ ] **Zero erros de hidratação** no console nos 5 fluxos (o Playwright falha em erro de
      console) **+** asserção de que o `min` do input de data em `/checkout` é a data do
      `page.clock`.
- [ ] Voltar do checkout cai no **catálogo**; `/carrinho` → `/checkout` **fecha o drawer**
      (adendo 2, C).
- [ ] Paridade visual e funcional confirmada nos aparelhos suportados — com atenção ao
      **"voltar" do celular** em iOS Safari e Chrome Android.
- [ ] `view-source:` de `/produto/<slug>` mostra **nome, descrição e preço** no HTML.
- [ ] Com uma promoção ativa cadastrada, o HTML e o JSON-LD trazem o **preço cheio**, e o desconto
      aparece no navegador logo depois da hidratação, sem erro no console (adendo 3, B). Ver o preço
      cheio por um instante é **exceção aceita à régua de paridade**.
- [ ] `view-source:` de `/` **e de cada rota de categoria** mostra os produtos no HTML —
      o SSG não regrediu para render dinâmico (guarda do D9: `useSearchParams` fora de
      `<Suspense>` derruba o estático em silêncio). *Adicionado em 2026-08-27 — ver
      [seo.md](seo.md).*
- [ ] OG por produto validado no depurador da Meta **e** num envio real de WhatsApp.
- [ ] Lighthouse mobile: **LCP melhor que o baseline** do item 2.
- [ ] URLs `?item=<id>` antigas respondem **301** para o slug — nenhuma vira 404.
- [ ] `?categoria=<x>` responde **301** para a rota da categoria: `/<x>`, e `/diversos` no caso de
      `misc` (adendo 3, C). Nenhuma URL com query entra no sitemap.
- [ ] Zoom e seletor de plaquinha e balão no diálogo: "voltar" fecha **só** a camada aberta;
      "voltar" de novo fecha o diálogo (iOS Safari **e** Chrome Android).
- [ ] `sitemap.xml` e `robots.txt` servidos e válidos no Search Console.
- [ ] **Consentimento intacto**: recusar o banner ⇒ nenhum script de Meta/Google carregado
      (regressão dos [ADR-0003](adr/0003-rastreamento-meta-pixel.md) / [ADR-0008](adr/0008-conversoes-google-ads.md)).
- [ ] Nenhum `history.pushState` manual no código, exceto a camada do
      diálogo de produto: zoom e seletor (D6 e [adendo 4](adr/0009-migracao-nextjs.md), A).

## Janela de convivência

Enquanto a v1.2 é construída, **a v1.1 continua no ar vendendo**. Consequência operacional:

- A **base Next vive na branch `next`** durante toda a janela; `main` continua sendo a base
  CRA. Regras completas em
  [branches-e-deploy.md](branches-e-deploy.md#branch-de-integração-durante-a-migração-v12).
- Hotfix de produção entra pelo fluxo normal na base CRA (`main` → `production`, com
  permissão humana) e depois é **reaplicado em `next`** — `cherry-pick` quando aplica limpo;
  à mão caso contrário.
- [`src/data/products.ts`](../src/data/products.ts) fica **congelado byte a byte** entre as
  duas bases. Produto novo/preço alterado durante a janela sincroniza com
  `git checkout main -- src/data/products.ts`, rodado **na branch `next`**. O comando troca o
  arquivo inteiro: por isso ele só é editado em `main`, inclusive para criar o `slug`
  ([ADR-0009](adr/0009-migracao-nextjs.md), adendo 3, A).
- É o único ponto de atrito real da versão — não há features concorrentes, porque a migração
  **é** a versão.

## Backlog herdado da v1.1

| Card | Destino na v1.2 |
|---|---|
| [#14](https://trello.com/c/Ts2Zrsz5) — ADR de lazy loading de imagens | **Fechado pela migração** — absorvido pelo `next/image` (D7); [ADR-0007](adr/0007-carregamento-de-imagens.md) passa a revisado. |
| [#41](https://trello.com/c/qy8cc64S) — documentar regras de comportamento | **Promovido** — os E2E do item 1 *são* essa documentação, executável. |
| [#13](https://trello.com/c/9Wmoxfun) — SPEC das regras de adicionais | Independe de framework. Entra se sobrar espaço; senão, v1.3. |
| [#30](https://trello.com/c/rs4YzbD4) — diálogo como bottom sheet no mobile | **Adiado.** D5 reescreve o diálogo; mexer no visual antes seria retrabalho garantido. |
| [#18](https://trello.com/c/cp3si14Y) — raio/cobertura de entrega | **Vai para v1.4** — e **sem decisão herdada**: a de 2026-07-06 (frete por distância, nunca mergeada) foi descartada em 2026-11-02. A v1.4 decide do zero, em ADR novo. |
| [#3](https://trello.com/c/wd1RpfrY) — "lembrar meus dados" | **Adiado para v1.5**, quando a discussão de conta de cliente for real. |

## Fora do escopo

Explicitamente **não** entram na v1.2, mesmo que tentador durante a migração:

- Pagamento online, carrinho persistido no servidor, pedidos em banco.
- Sistema de entregas, geocoding, cálculo de frete (**v1.4**).
- Produtos vindos de banco/CMS — seguem em `products.ts` (**v1.3**).
- Painel administrativo, autenticação, controle de estoque.
- Canal de contato dentro do checkout, política de estorno/troca (**v1.5**, com apoio
  jurídico).
- Qualquer redesenho de UI. Paridade é a régua.

## Roadmap declarado (contexto, não compromisso desta versão)

| Versão | Entrega | Observação |
|---|---|---|
| **v1.3** | Produtos saem do TS para banco/CMS; **preço autoritativo no servidor**; feed estruturado | Invisível para o cliente. Pré-requisito de segurança da v1.5: o servidor precisa recalcular o preço, nunca confiar no que vem do navegador. |
| **v1.4** | Entregas: endereço, distância viária, taxa, cobertura, agenda | A mais complexa, e **sem decisão aceita**: a anterior (proxy `/api/frete` + geocoder, 2026-07-06) foi descartada em 2026-11-02 por ter envelhecido antes de ser implementada. Abre com ADR novo; a v1.2 deixa pronto o Route Handler nativo, se ele for o caminho. |
| **v1.5** | Pagamento online (Pix + cartão), pedido persistido, notificação ao lojista; WhatsApp vira suporte | Exige decisões ainda em aberto: estoque, operação dos pedidos, termos de serviço e política de estorno (com advogado). |

**Por que o SEO vem primeiro:** a v1.2 vai ao ar sozinha, com **uma variável mudando**. Se
pagamento entrasse junto e a conversão oscilasse, não haveria como saber o que causou o quê.

## Governança

Sem exceções ao [como-trabalhamos.md](como-trabalhamos.md) e ao
[branches-e-deploy.md](branches-e-deploy.md):

- **Base de PR durante a migração** (decisão de 2026-09-16 — regras completas em
  [branches-e-deploy.md](branches-e-deploy.md#branch-de-integração-durante-a-migração-v12)):
  cada item do escopo fechado nasce em sua própria branch, mas o **alvo do PR depende da
  base**:
  - **itens 1, 2, 2a e 2b** (smoke set E2E, baseline, `slug` e data da promoção) e todo o
    trabalho **pré-scaffold** → PR para **`main`** (base CRA);
  - **itens 3 a 13** (B3–B13) → PR para **`next`**, a branch de integração de vida longa que
    nasce de `main` no scaffold e existe só durante a v1.2. Nenhum deles edita `products.ts`;
  - **fechamento:** **um** PR `next → main` quando todos os critérios de aceite passarem;
    depois `main → production`, com permissão humana. `next` é apagada.
- **`production` só com permissão humana explícita.**
- Decisão de arquitetura nova durante a migração → **novo ADR numerado**, não um parágrafo
  solto no PR.
