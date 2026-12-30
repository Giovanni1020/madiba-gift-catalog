# SEO do site — plano

> **O que este documento é:** o **plano** para tirar o site (`https://madibagarden.com/`) da
> invisibilidade na busca orgânica do Google. Diagnóstico medido + tarefas em ordem + estado
> de cada uma.
>
> **O que ele não é:** não cobre o que é do Google mas não é do site — Perfil da Empresa,
> bloco "Locais", Shopping, Ads. Isso vive em [`google-canais.md`](google-canais.md), que é
> um manual não-técnico. São dois canais distintos, com ferramentas e prazos distintos.
>
> **Estado medido em 2026-08-27**, contra o build em produção e o código da `main`.
> Toda afirmação de estado foi verificada no código ou no HTML servido.

## Como ler o estado das tarefas

Parte deste plano foi adiantada antes de o plano existir: o [ADR-0009](adr/0009-migracao-nextjs.md)
e o [`escopo-v1.2.md`](escopo-v1.2.md) (mergeados em 2026-08-25) já registram as decisões da
migração para Next.js. O plano **absorve** essas decisões — elas aparecem aqui marcadas, não
re-discutidas. Discordância com uma delas se resolve revisando o ADR, não ignorando-o.

| Marca | Significado |
|---|---|
| ✅ | **Feito em código** — está na `main` / em produção. |
| 📋 | **Decidido no papel** — registrado em ADR/escopo, mas **nenhuma linha de código existe**. |
| ⏳ | **Pendente** — nem decidido formalmente, nem executado. |
| ⏸️ | **Adiado de propósito** — fazer agora seria retrabalho (o motivo está no item). |

**Ponto de partida honesto (2026-08-27):** a migração inteira está em 📋. A `main` ainda é
CRA (`react-scripts 5.0.1`) e não existe branch de Next.js. O que já está ✅ é pouco e
pontual: redirect do domínio, lazy loading ([ADR-0007](adr/0007-carregamento-de-imagens.md))
e a instrumentação de conversão do Ads ([ADR-0008](adr/0008-conversoes-google-ads.md)).

---

## Parte 1 — Diagnóstico

### 1.1 O que NÃO é problema

Começar por aqui evita gastar esforço no lugar errado.

| Suspeita | Realidade |
|---|---|
| **"O checkout sai para o WhatsApp — isso prejudica o ranking."** | **Não.** O Google não tem sinal de ranqueamento para "a venda fecha dentro do site". Ele indexa e ranqueia **conteúdo**. Checkout interno **não subiria uma posição**. (Onde o WhatsApp *de fato* custa algo é no Merchant Center — ver [`google-canais.md`](google-canais.md).) |
| **Domínio duplicado** (`.vercel.app` + `madibagarden.com`) | ✅ Resolvido. `madiba-garden.vercel.app` responde **308** para o domínio canônico. |
| **`robots.txt` bloqueando algo** | [`robots.txt`](../public/robots.txt) é `User-agent: * / Allow: /`. Correto. |
| **Peso do bundle** | `main.js` = **214 KB** servido. Não é o gargalo de indexação. (É custo de LCP — pesa no Índice de qualidade do Ads.) |
| **Imagens carregando de uma vez** | ✅ Já resolvido — `loading="lazy"` como baseline ([ADR-0007](adr/0007-carregamento-de-imagens.md)). |
| **Telefone divergente entre site e Google** | ✅ Batem. [`config.ts`](../src/config.ts) tem `555186103494` = (51) 98610-3494, igual ao do Perfil da Empresa. |

**Conclusão:** não é performance nem configuração. É **arquitetura de URL e ausência de conteúdo**.

### 1.2 O gargalo central: uma URL só

O app é **CRA com CSR puro** — sem SSR, sem prerender, sem geração estática. O HTML servido
em produção é o shell:

```html
<div id="root"></div>
<script defer src="/static/js/main.bcdabd30.js"></script>
```

E o estado de navegação **não cria URL nova**:

| O que o usuário navega | Como vive na URL | Para o Google |
|---|---|---|
| Produto aberto | `?item=<id>` via `replaceState` ([ADR-0004](adr/0004-navegacao-entre-itens-no-dialogo.md)) | Não é rota. Não é descoberta. |
| Categoria / ordem / busca | `?categoria=`, `?ordem=`, `?q=` ([ADR-0001](adr/0001-filtros-na-url.md)) | Idem. |
| Checkout | View em estado de componente ([`App.tsx:29`](../src/App.tsx#L29)) | Inexistente. |

**Resultado medido:** os **39 produtos** de [`products.ts`](../src/data/products.ts)
(contagem de 2026-08-27 — o número muda com o catálogo; a fonte é o arquivo) não têm página
nenhuma. O Google conhece **1 (uma)** URL do site.

**Por que isso é fatal:** uma URL compete pelos termos que cabem no seu `<title>`, `<h1>` e
corpo. Não existe página sobre "buquê de girassol com chocolate", então **não há o que
ranquear** para essa busca. Multiplique por ~39 produtos × cada intenção (ocasião, flor, faixa
de preço). Nenhuma meta tag fura esse teto.

**Agravante — nenhum link rastreável:** os cards são `<article>` com `onClick`
([`ProductCard.tsx:69`](../src/components/ProductCard.tsx#L69)), não `<a href>`. Googlebot
segue `href`, não `onClick`. Mesmo renderizando o JS (e ele renderiza), **não há destino para
descobrir**. Os dois problemas se reforçam: criar URLs sem links não resolve, e vice-versa.

**Terceiro efeito, que não é sobre Google:** o preview de link do WhatsApp também sai do
`index.html` único. **Qualquer** link compartilhado — inclusive `?item=40` — mostra o mesmo
card genérico "Madiba Garden — Buquês & Cestas". Num negócio cujo funil fecha no WhatsApp,
isso é perda direta de conversão. E é o ganho de prazo mais curto do plano inteiro: OG por
produto paga em **dias**, não meses.

### 1.3 Estado atual, item por item

| # | Item | Estado | Onde | Resolve sem migrar? |
|---|---|---|---|---|
| 1 | URLs por produto | ❌ Inexistentes | — | **Não** |
| 2 | Links `<a href>` internos | ❌ Nenhum | [`ProductCard.tsx:69`](../src/components/ProductCard.tsx#L69) | **Não** |
| 3 | JSON-LD `Product` / rich result | ❌ Ausente (exige página por produto) | — | **Não** |
| 4 | Open Graph / Twitter Card | ⚠️ Completos, mas **estáticos** — um preview só para o site inteiro | [`index.html`](../public/index.html) | **Não** |
| 5 | `sitemap.xml` | ❌ Devolve `200 text/html` (shell do SPA) | — | Sim, mas ⏸️ (B7) |
| 6 | 404 real | ❌ Qualquer URL devolve `200` com a home → *soft 404* | [`vercel.json`](../vercel.json) | Sim, mas ⏸️ |
| 7 | `<link rel="canonical">` | ❌ Ausente | [`index.html`](../public/index.html) | Sim, mas ⏸️ |
| 8 | `<h1>` | ❌ **Não existe.** Maior heading da página é `<h3>` | [`Header.tsx:6`](../src/components/Header.tsx#L6) | Sim → A1 |
| 9 | JSON-LD do negócio (`Florist`) | ❌ Ausente | — | Sim → A4 |
| 10 | Cidade / região no conteúdo | ❌ **Zero menções** a Alvorada, endereço ou bairro | grep em `src/` + `public/` | Sim → A3, A9 |
| 11 | `<title>` / `description` | ⚠️ Genéricos, sem termo de cabeça nem localidade | [`index.html:42`](../public/index.html#L42) | Sim → A2 |
| 12 | Conteúdo textual | ⚠️ Só nomes e descrições curtas de produto | — | Sim → A9 |
| 13 | `alt` das imagens | ⚠️ Presentes mas rasos (`alt={name}`) | [`ProductCard.tsx:86`](../src/components/ProductCard.tsx#L86) | Sim → A8 |
| 14 | Search Console | ❌ Sem verificação no HTML | — | Sim → A0 |
| 15 | Hierarquia de headings | ⚠️ `h3` sem `h2` acima | [`ProductGrid.tsx`](../src/components/ProductGrid.tsx) | Sim → A8 |
| 16 | `lang` do documento | ✅ `pt-BR` | [`index.html:2`](../public/index.html#L2) | — |

> **Item 10 é o achado mais desproporcional.** A loja fica em **Alvorada/RS** e o site não diz
> isso em lugar nenhum. Busca de flor é busca com localidade. Custa uma tarde e não depende
> de framework nenhum.

---

## Parte 2 — O que já foi adiantado na `main`

Inventário do que existe hoje, para o plano não refazer nem contradizer:

| O quê | Estado | Onde |
|---|---|---|
| Decisão de migrar para **Next.js App Router, SSG, sem `output: "export"`** | 📋 | [ADR-0009](adr/0009-migracao-nextjs.md) D1, D2 |
| Rotas: `/produto/[slug]`, `/buques` etc.; `slug` estável escrito à mão; **301 de `?item=` e `?categoria=`** | 📋 | D3, D4, D10 |
| Diálogo/carrinho viram **intercepting routes**; `overlayHistory.ts` **deletado**; checkout vira rota | 📋 | D5 |
| Lightbox mantém "voltar", preservando `history.state` do Next | 📋 | D6 |
| `next/image` em toda mídia | 📋 | D7 (revisa [ADR-0007](adr/0007-carregamento-de-imagens.md)) |
| Metadata API, `generateMetadata()` por produto (OG com foto), `sitemap.ts`, `robots.ts`, JSON-LD `Product` + negócio | 📋 | D8 |
| Filtros: `useSearchParams` sob `<Suspense>`; regra de canônicas | 📋 | D9, D10 |
| Recorte de entrega: itens de escopo fechado, critérios de aceite e janela de convivência com a v1.1 | 📋 | [`escopo-v1.2.md`](escopo-v1.2.md) |
| Revisões formais dos ADRs 0001, 0004 e 0007 | 📋 | seções "Revisão" anexadas em cada um |
| Auditoria do ADR-0009 (fatos conferidos no código; lacunas do D5 fechadas: swipe via `replace`, filtros na query, mecânica dos 301) | 📋 | adendo de 2026-08-27 no próprio [ADR-0009](adr/0009-migracao-nextjs.md) |
| Conversão do Google Ads (gtag, consentimento LGPD) | ✅ | [ADR-0008](adr/0008-conversoes-google-ads.md), [`google-ads.md`](google-ads.md) |
| Lazy loading de imagens (baseline) | ✅ | [ADR-0007](adr/0007-carregamento-de-imagens.md) |
| Redirect 308 `.vercel.app` → domínio | ✅ | Vercel |

**Leitura do inventário:** o adiantamento fechou as perguntas de produto/UX que travavam a
migração (diálogo × página, "voltar" do celular, categoria na URL, slug). O que **não**
começou é a execução — e a Trilha A inteira, que nenhum documento da `main` cobre.

---

## Parte 3 — O plano

### Trilha A — no CRA atual, antes/durante a migração

**O filtro que define esta trilha:** o [`escopo-v1.2.md`](escopo-v1.2.md) declara uma
**janela de convivência** — enquanto a migração é construída, a v1.1 (CRA) segue no ar, e
hotfix é **reaplicado à mão** na base Next. Logo, todo item feito agora é trabalho tocado
duas vezes. A pergunta de corte não é "isso melhora SEO?" — é "**isso sobrevive à
migração?**". Conteúdo sobrevive (migra junto); encanamento que o Next refaz sozinho, não.

Cada item vira uma branch pequena → PR para `main`.

| ID | Estado | Tarefa | Esforço | Sobrevive porque… |
|---|---|---|---|---|
| A0 | ⏳ | **Search Console: verificar propriedade + anotar baseline** (páginas indexadas — deve dar 1 —, consultas, posição média; usar Inspeção de URL para ver como o Google renderiza o SPA) | 1 h | Não é código. E o próprio ADR-0009 exige o baseline ("sem número de antes, não há como provar o ganho"). **Pré-requisito de tudo.** |
| A1 | ⏳ | **`<h1>` real**: transformar a tagline ([`Header.tsx:18`](../src/components/Header.tsx#L18)) em `<h1>` com termo de cabeça + localidade — `Floricultura em Alvorada — Buquês, Cestas e Presentes` — mantendo a aparência via CSS | 30 min | O texto migra; só muda de arquivo. Na migração, cada rota de categoria e produto ganha o seu. |
| A2 | ⏳ | **`<title>`/`description` com intenção de busca.** Hoje: `Madiba Garden — Buquês & Cestas` — não contém "floricultura" nem localidade. Proposta: `Floricultura em Alvorada RS \| Buquês e Cestas — Madiba Garden` + description com entrega e WhatsApp. Atualizar `og:*`/`twitter:*` junto | 30 min | O texto migra para a Metadata API. |
| A3 | ⏳ | **NAP no rodapé**: nome, endereço completo, telefone, horário e área de entrega **em texto no HTML**, idêntico ao Perfil da Empresa. Endereço/horário viram constantes em [`config.ts`](../src/config.ts), junto do `STORE_PHONE` | 2 h | Componente e dado migram inteiros. Resolve o item 10 e alimenta o A4. NAP divergente entre site e Google é sinal ruim — fonte única no código. |
| A4 | ⏳ | **JSON-LD `Florist`** (subtipo de `LocalBusiness` — mais específico, satisfaz o D8): nome, telefone, endereço, `areaServed`, horários, `sameAs` (Instagram/Facebook). Validar em `search.google.com/test/rich-results` antes de dar como pronto | 2 h | O JSON é o mesmo; na migração vira componente do `app/layout.tsx`. `Product` **não** entra aqui — exige página por produto (fica na Trilha B). |
| A8 | ⏳ | **Headings + `alt`**: `<h2>` de seção acima da grade ([`ProductGrid.tsx`](../src/components/ProductGrid.tsx)); `alt` descritivo em vez de `alt={name}` — descrever o que se vê. Alimenta o Google Imagens, que para floricultura é tráfego real | 2 h | Conteúdo puro; o `alt` sobrevive ao `next/image`. |
| A9 | ⏳ | **Conteúdo com localidade**: duas seções na home — "Sobre a loja" (texto, foto da fachada, história) e "Área e condições de entrega" (a busca de maior intenção de compra do setor) | 1 dia | Conteúdo puro — e é o item de maturação mais lenta (semanas para indexar). Quanto antes no ar, melhor. |
| A5 | ⏸️ | ~~`canonical` único na raiz~~ | — | A regra inteira mudou no D10 (canônica por rota + **301** de `?categoria=`, que é diretiva, não dica). Fazer a versão de agora seria escrever a regra errada. |
| A6 | ⏸️ | ~~`sitemap.xml` à mão em `public/`~~ | — | Com 1 URL é inútil para descoberta, e o D8 já prevê `app/sitemap.ts` **gerado** de `PRODUCTS`. 100% descartado na migração. A verificação do GSC (A0) não depende dele. |
| A7 | ⏸️ | ~~404 real via `vercel.json`~~ | — | O `vercel.json` **deixa de existir** na migração (escopo v1.2, item 12) e o Next trata rota inexistente nativamente. **Exceção:** se a migração escorregar além de ~2 meses, o *soft 404* volta a valer 1 h de conserto — ele corrói a confiança do site inteiro. |

**Total da trilha filtrada (A0–A4, A8, A9):** ~1,5 dia de código + 1 dia de escrita.
Não quebra o teto de uma URL, mas tira o site do chão e constrói o baseline.

### Trilha B — a migração (v1.2)

Os itens abaixo são o escopo fechado do [`escopo-v1.2.md`](escopo-v1.2.md), reproduzidos aqui
**só como checklist de acompanhamento** — a especificação de cada um vive lá e no
[ADR-0009](adr/0009-migracao-nextjs.md). Os em 📋 estão decididos, mas não executados.

| # | Estado | Item |
|---|---|---|
| B1 | ✅ | **Smoke set E2E (Playwright): 5 fluxos**, escritos **contra o app CRA atual** — a prova de paridade da migração: **(1)** filtro → URL canônica; **(2)** abrir produto do catálogo filtrado → trocar de item 2× (swipe/setas) → "voltar" — **base CRA:** fecha o diálogo sem desfazer trocas (caso do adendo do [ADR-0009](adr/0009-migracao-nextjs.md)); **base Next:** as trocas são `replace`, e o "voltar" fecha o modal e volta ao catálogo; **(3)** **base CRA:** reload com `?item=` + filtro ativo reabre o diálogo navegando a lista filtrada; **base Next:** reload de `/produto/<slug>?categoria=…&ordem=…` mostra o produto em **modo página**, navegando a lista da query, e o **X** devolve o catálogo com a categoria, a ordem e a busca da query (adendo 2, A/B; adendo 5, A); **(4)** carrinho → checkout → URL do `wa.me` correta; **(5)** banner LGPD recusado ⇒ nenhum script de terceiro. Zoom + "voltar" fica no QA de aparelho (B13). Entregue na [entrega 0003](entregas/0003-carrinho-e-testes-e2e.md); como rodar em [testes-e2e.md](testes-e2e.md) |
| B2 | 📋 | Baseline de métricas: Lighthouse/PageSpeed em produção + Search Console (**= A0 deste plano**) |
| B2a | ✅ | `slug` em todos os produtos, em `main`, antes do scaffold (**adendo 3: A**) |
| B2b | ✅ | Data da promoção lida num ponto só, em `main`, antes do scaffold (**adendo 3: B**) |
| B3 | 📋 | Scaffold Next.js App Router; `react-scripts` → Next; testes → Vitest |
| B4 | 📋 | Lift-and-shift: paridade total com tudo `"use client"`, build verde, E2E verdes |
| B5 | 📋 | `useFilter` → `useSearchParams` sob `<Suspense>` |
| B6 | 📋 | `/produto/[slug]` SSG, com o `slug` do B2a; **301 de `?item=`** (mecânica: ver adendo do ADR-0009, ponto 3, fechada no **adendo 2: E**; verificação no **adendo 3: D**); acesso direto abre o produto em **modo página** (**adendo 2: A**) |
| B7 | 📋 | Rotas de categoria SSG, incluindo `/diversos` (**adendo 3: C**); chips viram `<Link>`; **301 de `?categoria=`** (só na home); sitemap/robots gerados; `categoria` na query **só nas URLs de produto e de carrinho** (**adendo 2: B**; **adendo 5: B**) |
| B8 | 📋 | Diálogo/carrinho/checkout viram rotas (intercepting); `overlayHistory.ts` deletado — **conforme adendo do ADR-0009** (swipe via `router.replace`; filtros acompanham na query do produto e do carrinho, e o checkout fica limpo: **adendo 5**) e o mapa de transições + as **4 verificações obrigatórias** como primeiros itens do checklist (**adendo 2: C**) |
| B9 | 📋 | `next/image` em toda mídia + revisão do CSS de imagem |
| B10 | 📋 | `generateMetadata()` por produto (**OG com a foto**), JSON-LD `Product` + negócio; variantes usam `AggregateOffer` (**adendo 2: F**); preço cheio, sem promoção (**adendo 3: B**) |
| B11 | 📋 | Env `REACT_APP_*` → `NEXT_PUBLIC_*` (local + Vercel) |
| B12 | 📋 | `vercel.json` → `headers()` no `next.config` |
| B13 | 📋 | QA nos aparelhos de [aparelhos-suportados.md](aparelhos-suportados.md), foco no "voltar" |

**A ordem B1 → B2 → B3/B4 → resto é inegociável** (ADR-0009, Notas): paridade primeiro com
tudo `"use client"`, otimização depois. Misturar as duas etapas é o jeito garantido de não
saber o que quebrou.

> **Alterações de escopo registradas por este plano (2026-08-27, Filipe):**
>
> 1. **Critério de aceite novo** no [`escopo-v1.2.md`](escopo-v1.2.md): `view-source:` de
>    `/` **e das rotas de categoria** mostra os produtos no HTML. Motivo: a regra do D9
>    (`useSearchParams` fora de `<Suspense>` derruba o SSG) falha **em silêncio** — o build
>    passa e o HTML vem vazio — e o critério existente só cobria as páginas de produto.
>    Regra que não se verifica não é regra; agora é um check binário na promoção da versão.
> 2. **O E2E do item 1 do escopo foi recortado para um smoke set de 5 fluxos** (ver B1).
>    Suíte ampla não paga o custo num projeto deste tamanho; zero teste deixaria a troca de
>    framework de um site **que está vendendo** sem prova de paridade. O recorte cobre só o
>    que quebra venda — e é escrito **antes** da migração, senão perde o sentido (E2E
>    escrito depois só testa o app novo contra ele mesmo).

**Onde o custo realmente está** — não é "aprender Next":

| Parte | Custo | Por quê |
|---|---|---|
| **B1 — o smoke set E2E** | Baixo-médio (meio dia a 1 dia), e vem antes de tudo | Recortado de suíte ampla para 5 fluxos (alteração de escopo acima) — cobre só o que quebra venda. Escrito contra o app atual é o que o torna prova de paridade. |
| **CSS de mídia × `next/image`** | Alto | 2.368 linhas de CSS; aspect ratios e `object-fit` reconferidos contra o wrapper injetado. |
| **Cache do App Router** | Médio, difuso | Não é uma tarefa; é onde o tempo some. |
| **Server/Client split (B5)** | Médio | Errar derruba o SSG **silenciosamente** — build passa, HTML vem vazio. |
| Rotas, slug, 301, metadata (B6–B10) | Médio | Mecânico, bem especificado. |
| Lift-and-shift (B3/B4) | Baixo-médio | A camada pura ([`filterParams.ts`](../src/hooks/filterParams.ts), [`checkoutMessage.ts`](../src/components/checkoutMessage.ts)) migra sem tocar, com os testes. |

---

## Parte 4 — Next.js: o mínimo que precisa estar entendido antes do código

Objetivo declarado da migração é duplo: resolver o SEO **e aprender Next.js**. Esta seção
serve ao segundo — explica o porquê, não só o o quê.

### SSG, SSR, ISR — qual é o nosso caso e por quê

| Estratégia | O que é | Aqui |
|---|---|---|
| **SSG** | HTML gerado **no build**, servido como arquivo estático | ✅ É o nosso caso. O catálogo é um array em TS; muda quando alguém edita `products.ts` e deploya. |
| **SSR** | HTML gerado **a cada request** | ❌ Não há dado por usuário nem por request. Só adicionaria latência. |
| **ISR** | Estático que se revalida sozinho | ⏳ Não agora — mas a porta fica **aberta de propósito**: o D2 rejeita `output: "export"` exatamente para a v1.3 (produtos no servidor) não exigir uma segunda migração. |
| **CSR** | O que temos hoje | Continua existindo — carrinho, diálogos e filtros seguem React no navegador. |

**O ponto que costuma confundir:** migrar **não** é abandonar o client-side. É a primeira
pintura vir em HTML pronto e o React "hidratar" por cima. A interatividade continua igual.

### A fronteira `'use client'`

No App Router, todo componente é **Server Component** por padrão (roda no build, não vai
para o bundle). `'use client'` marca onde o código passa a ir para o navegador.

| Fica Server Component | Vira `'use client'` |
|---|---|
| Páginas de produto e categoria (o HTML do catálogo) | [`CartContext.tsx`](../src/context/CartContext.tsx) (`useReducer` + `sessionStorage`) |
| [`Header.tsx`](../src/components/Header.tsx), rodapé/NAP, JSON-LD | [`ToastContext.tsx`](../src/context/ToastContext.tsx) |
| Conteúdo estático (sobre, entrega) | [`ExtrasDialog.tsx`](../src/components/ExtrasDialog.tsx), [`CartDrawer.tsx`](../src/components/CartDrawer.tsx), [`Checkout.tsx`](../src/components/Checkout.tsx), [`FilterBar.tsx`](../src/components/FilterBar.tsx) |

O caso interessante é o card ([`ProductCard.tsx`](../src/components/ProductCard.tsx)): o
**conteúdo** (nome, preço, imagem) precisa ser HTML do servidor; o **botão "Adicionar"**
precisa de cliente. Padrão: card Server Component com o botão extraído para um filho
`'use client'`.

### As três armadilhas conhecidas

1. **`useSearchParams()` derruba o SSG.** Ele empurra a rota para renderização dinâmica — e
   se a home vira dinâmica, a migração perde o sentido. A saída (D9): o consumo dos params
   fica num Client Component **sob `<Suspense>`**, e a página renderiza todos os produtos no
   HTML estático. Numa URL filtrada, a lista completa pisca antes do filtro aplicar —
   idêntico ao comportamento de hoje, e irrelevante para o crawler.
2. **Hidratação × `window`.** [`useFilter.ts:33`](../src/hooks/useFilter.ts) lê
   `window.location.search` no *initializer* do `useState` — no servidor `window` não existe.
   É o primeiro lugar a quebrar, e o motivo de o B5 ser um item próprio.
3. **Hidratação × estado do navegador.** É a armadilha 2 generalizada, e a mais traiçoeira:
   `"use client"` diz o que vai para o *bundle*, **não** "roda só no navegador" — na build o
   Next executa o componente no servidor e o React hidrata **assumindo saída idêntica**.
   Divergência de **texto/estrutura** dá erro no console; divergência de **atributo** é
   **silenciosa** em produção — o DOM fica com o valor do servidor e nada corrige depois.
   **Regra (adendo 2, D — item de revisão de PR):** estado vindo do navegador (URL, storage,
   relógio, viewport) **nunca** é lido no *initializer* do `useState`; é semeado em
   `useEffect` ou lido via `useSyncExternalStore` com `getServerSnapshot`. Três arquivos já
   mapeados: [`useFilter.ts:33`](../src/hooks/useFilter.ts) (quebra a build),
   [`useConsent.ts:21`](../src/hooks/useConsent.ts) (banner pisca — F9) e
   [`Checkout.tsx:147-148`](../src/components/Checkout.tsx) (`min`/`max` presos no dia da
   build — F10). Os dois últimos já foram corrigidos na base CRA
   ([entrega 0001](entregas/0001-correcoes-base-cra.md)); falta o `useFilter.ts` (card #64).
   Ver [`achados-pre-migracao.md`](achados-pre-migracao.md).

---

## Parte 5 — Ordem de execução consolidada

> **Revisada em 2026-08-30.** A versão anterior ia do fim da Trilha A **direto** para
> `B1–B13`. A leitura de código feita no desenho dos E2E — registrada em
> [`achados-pre-migracao.md`](achados-pre-migracao.md) — mostrou que **o B1 não era
> acionável** como especificado: faltam âncoras de seletor, o carrinho fechado torna o teste
> falso-verde, e sem um build de teste o fluxo (5) não roda. **Dois degraus entraram** (itens
> 8 e 9). O resto da ordem não mudou.

| Ordem | Tarefa | Card | Estado | Esforço |
|---|---|---|---|---|
| 1 | A0 — Search Console + baseline (habilita medir tudo; = B2) | #56 | ⏳ | 1 h |
| 2 | A2 — `title`/`description` | #58 | ⏳ | 30 min |
| 3 | A1 — `<h1>` | #58 | ⏳ | 30 min |
| 4 | A3 — NAP no rodapé + `config.ts` | #59 | ⏳ | 2 h |
| 5 | A9 — Seções "sobre" e "entrega" | #60 | ⏳ | 1 dia |
| 6 | A4 — JSON-LD `Florist` | #61 | ⏳ | 2 h |
| 7 | A8 — Headings + `alt` | #62 | ⏳ | 2 h |
| 8 | **Correções na base CRA** — F1, F6, F3 (âncoras do B1); F2 (+F4), F5; **F9 e F10** (hidratação — adendo 2, D). O card **#48** nasceu já na forma **SSR-safe**, na [entrega 0003](entregas/0003-carrinho-e-testes-e2e.md). Ver a [entrega 0001](entregas/0001-correcoes-base-cra.md) | #71 a #75 | ✅ | ~3 h |
| 9 | **Build de teste + travas** — `.env.test` **carregado pelo Playwright e injetado em `webServer.env`** (ver F8 nos achados) — não há script de build separado; bloqueio de rede, `page.clock`. Ver a [entrega 0003](entregas/0003-carrinho-e-testes-e2e.md) | #50/#41 | ✅ | — |
| 10 | B1 — smoke set (5 fluxos). Ver a [entrega 0003](entregas/0003-carrinho-e-testes-e2e.md) e [testes-e2e.md](testes-e2e.md) | #41 | ✅ | meio dia a 1 dia |
| 10a | B2a e B2b — `slug` e data da promoção, em `main`, antes do scaffold | [#80](https://trello.com/c/STw4ZoIU) | ✅ | — |
| 11 | B3–B13 — a migração, na ordem do escopo | #63–#70 | 📋 | Ver [`escopo-v1.2.md`](escopo-v1.2.md) |
| 12 | Conteúdo recorrente — páginas de ocasião (prioridade: **Dia das Mães, Dia dos Namorados, aniversário** — os picos de venda da loja) | — | ⏳ | Contínuo |

> **Por que tudo que toca `src/` vem antes do item 11.** A **janela de convivência**
> ([`escopo-v1.2.md`](escopo-v1.2.md)) mantém a v1.1 (CRA) no ar durante toda a migração, e
> hotfix é **reaplicado à mão** na base Next. Logo: o que for escrito na base CRA **antes** do
> scaffold é carregado de graça pelo lift-and-shift; o que for escrito **depois** é trabalho
> feito **duas vezes**. Isso vale para a Trilha A inteira, para o item 8, e também para o card
> **#48** (persistência do carrinho), que é mudança na mesma base.
>
> **Onde cada coisa é mergeada:** o item 11 acontece na branch **`next`** (a branch de
> integração da v1.2, criada no scaffold); tudo que vem antes dele entra em **`main`**, que
> continua sendo a base CRA e a base de hotfix — ver
> [branches-e-deploy.md](branches-e-deploy.md#branch-de-integração-durante-a-migração-v12).
>
> É por isso que a Trilha A é **sequencial antes da migração**, e não paralela a ela.

> ⚠️ **Sobre o item 12 — o que vale e o que não vale criar.** Página local por região é
> prática comum e funciona — **quando cada página tem conteúdo real e distinto**. O que o
> Google penaliza é o padrão *doorway page*: gerar `/entrega-<bairro>` em série com o mesmo
> texto e só o nome trocado. Para o nosso caso: Alvorada é pequena — páginas **por bairro**
> seriam cópias finas umas das outras (risco sem ganho; a informação de bairro cabe na seção
> única de entrega do A9). O que faz sentido criar: páginas por **ocasião** (Dia das Mães,
> aniversário, romance — cada uma com sortimento e texto próprios) e, no máximo, uma página
> por **município vizinho** atendido, se taxa/prazo/área realmente diferirem entre eles.

> **Aviso honesto sobre a migração:** migrar sozinho não move o tráfego. Dezenas de URLs com duas
> linhas de descrição cada são *thin pages* — o Google indexa e ranqueia na página 5. A
> migração **remove o teto**; conteúdo é o que preenche o espaço. Por isso A9 vem antes.
> A exceção é o OG por produto (B10): paga em conversão de WhatsApp desde o primeiro link,
> sem depender de indexação.

---

## Parte 6 — Como medir

**Search Console** é a régua do orgânico:

| Métrica | O que significa |
|---|---|
| **Páginas indexadas** | Hoje: 1. Depois da migração: uma por produto + as 4 categorias (~44 com o catálogo atual). O indicador mais direto de sucesso. |
| **Consultas com impressão** | Hoje: quase só "madiba garden" (marca). Objetivo: busca genérica — "floricultura alvorada", "buquê para entregar". |
| **Posição média por consulta** | Onde o progresso real aparece. |
| **CTR por consulta** | CTR baixa com boa posição = `title`/`description` fracos. |
| **Cobertura / soft 404** | Deve ficar limpo depois da migração. |
| **Core Web Vitals / LCP** | Critério de aceite da v1.2 (LCP melhor que o baseline). Também alimenta o Índice de qualidade do Ads → CPC menor. |

**Prazos, para calibrar expectativa:** indexação leva **semanas** para refletir — não avaliar
a Trilha A antes de ~30 dias de dados. O OG por produto se mede no depurador da Meta e num
envio real de WhatsApp, e aparece em **dias**.

---

## Parte 7 — Encaminhamento no Trello

> ⚠️ **Isto é sugestão, não criação — conferir os cards existentes antes de executar.**
> O board já tem cards e esta sessão **não teve acesso a ele**. O
> [`escopo-v1.2.md`](escopo-v1.2.md) referencia pelo menos #3, #13, #14, #18, #30 e #41 no
> backlog herdado — e alguns **já são** itens desta lista com outro nome (ex.: o **#41**,
> "documentar regras de comportamento", foi promovido a ser exatamente o smoke set E2E do
> card 7 abaixo). Criar duplicata é pior que não criar. Formato e estrutura de card:
> [`trello-padrao.md`](trello-padrao.md).

Estimativa: **~15 cards** — 6 da Trilha A, 9 da Trilha B. A régua do fatiamento: um card por
branch pequena na Trilha A; na Trilha B, um por item do escopo, fundindo só os acoplados
(que não fazem sentido entregues separados).

| # | Título sugerido | Cobre | Prioridade |
|---|---|---|---|
| 1 | Baseline de medição: Search Console + Lighthouse | A0 + B2 (mesma tarefa, dois painéis) | 🔴 **Primeiro de todos** |
| 2 | Head da home: `<title>`, `description` e `<h1>` com busca local | A2 + A1 (mesmos arquivos) | 🔴 |
| 3 | Rodapé NAP + dados da loja em `config.ts` | A3 | 🔴 |
| 4 | Seções "Sobre a loja" e "Área de entrega" na home | A9 | 🔴 (maturação lenta — quanto antes, melhor) |
| 5 | JSON-LD `Florist` no head | A4 | 🟡 |
| 6 | Headings de seção + `alt` descritivo nas imagens | A8 | 🟡 |
| 7 | Smoke set E2E (5 fluxos) contra o app CRA | B1 | 🔴 **Gate da migração** (provável #41 renomeado) |
| 8 | Scaffold Next.js + lift-and-shift com paridade | B3 + B4 | 🔴 |
| 9 | `useFilter` → `useSearchParams` sob `<Suspense>` | B5 | 🔴 |
| 10 | Slug em `Product` + rota `/produto/[slug]` + 301 de `?item=` | B6 | 🔴 |
| 11 | Rotas de categoria + 301 de `?categoria=` + sitemap/robots | B7 | 🔴 |
| 12 | Diálogo/carrinho/checkout como rotas (intercepting) | B8 | 🔴 |
| 13 | `next/image` em toda mídia + revisão do CSS | B9 | 🟡 |
| 14 | Metadata por produto (OG com foto) + JSON-LD `Product` | B10 | 🟡 |
| 15 | Env `NEXT_PUBLIC_*` + `headers()` no `next.config` + QA nos aparelhos | B11 + B12 + B13 | 🟡 (fecha a versão) |

**Ordem:** os cards 1–6 (Trilha A) podem andar já — qualquer ordem, desde que o 1 venha
primeiro. Os cards 7–15 seguem a ordem da tabela, que é a ordem do escopo — e essa o
ADR-0009 fixa como inegociável.

**Fora desta lista de propósito:** as tarefas do [`google-canais.md`](google-canais.md) —
não são código, e o dono é a loja, não o repo. Se quiserem rastrear no board, que seja
**um** card de acompanhamento ("Perfil da Empresa — verificação e otimização"), não um por
tarefa.

---

## Resumo executivo

O checkout no WhatsApp é irrelevante para SEO. O problema real: **uma URL, zero links
internos, nenhuma menção à cidade, nenhum dado estruturado, e um preview de link genérico
para o site inteiro**.

- **Trilha A** (⏳, ~2,5 dias): tudo que não depende de framework **e sobrevive à migração**.
  Sete itens; três foram cortados de propósito por virarem retrabalho.
- **Trilha B** (📋): a migração para Next.js — decidida no ADR-0009, recortada no
  escopo-v1.2, **só os preparativos em `main` feitos (B2a e B2b); a migração em si ainda sem código**. É o único item que muda a ordem de grandeza.
- O plano do canal irmão (Perfil da Empresa, com as 391 avaliações) está em
  [`google-canais.md`](google-canais.md) — e o maior retorno sobre esforço do projeto inteiro
  está lá, não aqui.

## Referências externas

- [Sunsetting Create React App — react.dev](https://react.dev/blog/2025/02/14/sunsetting-create-react-app)
