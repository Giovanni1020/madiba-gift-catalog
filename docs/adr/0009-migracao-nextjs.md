# ADR-0009 — Migração para Next.js (App Router)

- **Status:** Aceito — 2026-08-25
- **Contexto do projeto:** SPA em Create React App (React 18.2, TS 4.9), **sem router**, sem
  lib de estado, sem backend. Build estático na Vercel. Zero dependências de runtime além de
  `react`/`react-dom`.
- **Revisa:** [ADR-0001](0001-filtros-na-url.md) · [ADR-0004](0004-navegacao-entre-itens-no-dialogo.md) · [ADR-0006](0006-promocoes-por-tempo-limitado.md) (adendo 3, B) · [ADR-0007](0007-carregamento-de-imagens.md)
- **Escopo da versão:** [escopo-v1.2.md](../escopo-v1.2.md)

## Contexto

### O que motivou

O objetivo declarado da v1.2 é **busca orgânica e qualidade dos anúncios no Google**. Três
defeitos estruturais impedem isso hoje, e **nenhum deles se resolve dentro do CRA**:

1. **A página é HTML vazio.** [`public/index.html`](../../public/index.html) entrega
   `<div id="root"></div>`; todo o conteúdo nasce de 215 KB de JS no cliente (CSR). O
   Googlebot até executa JS, mas numa fila separada, com atraso e menor confiabilidade —
   e não há uma linha de texto de produto no código-fonte.
2. **Produto não tem endereço próprio.** O item aberto vive em `?item=<id>` sobre uma rota
   única ([ADR-0004](0004-navegacao-entre-itens-no-dialogo.md), D6). Sem URL por produto,
   nenhum buquê pode ranquear individualmente.
3. **O preview de link é único e genérico.** As tags Open Graph são estáticas no
   `index.html`. Qualquer link compartilhado no WhatsApp — inclusive `?item=40` — mostra o
   mesmo card "Madiba Garden — Buquês & Cestas". Num negócio cujo funil **termina no
   WhatsApp**, isso é perda direta de conversão.

Somam-se dois problemas de custo:

4. **Imagens cruas.** 4,3 MB em `public/images`, servidas como `<img>` sem `srcset` nem
   formato moderno. LCP ruim penaliza o Índice de qualidade do Google Ads
   ([ADR-0008](0008-conversoes-google-ads.md)) → CPC mais caro pelo mesmo clique.
5. **CRA descontinuado.** `react-scripts@5.0.1` é de 2022 e saiu da documentação oficial do
   React. O custo já é visível: TypeScript preso em ~4.9, `ignoreDeprecations: "6.0"` no
   `tsconfig.json`, `overrides` de `typescript` no `package.json`, e `@types/react`
   desalinhado (pendência aberta em [escopo-v1.md](../escopo-v1.md)).

### O que o projeto tem a favor

- **Zero dependências de runtime** além do React — nada para quebrar por incompatibilidade.
- Domínio já isolado em **funções puras** (`filterParams.ts`, `checkoutMessage.ts`,
  `frete.ts`): portam sem uma linha alterada.
- **Nenhum padrão removido no React 19** em uso (`defaultProps`, `propTypes`, string refs,
  class components) — verificado no código.
- Deploy já na Vercel.

### O destino de longo prazo

A v1.2 é o primeiro passo de um roteiro acordado: v1.3 (produtos no servidor), v1.4
(entregas), v1.5 (pagamento online) — ver [escopo-v1.2.md](../escopo-v1.2.md). Isso **não é
justificativa** da migração; o SEO se sustenta sozinho. Mas decide escolhas abaixo,
sobretudo D2.

Nota: quando este ADR foi escrito, uma decisão de **frete por distância** (2026-07-06) já
havia aceito uma **função serverless** `/api/frete` com chave de provedor no servidor — o
invariante "100% estático" já estava rompido por decisão anterior. Essa decisão vivia só na
branch `feat/frete-distancia`, numerada como "ADR-0006", e foi **descartada em 2026-11-02**
(branch apagada, feature obsoleta antes de ser implementada); o número 0006 hoje é
[Promoções por tempo limitado](0006-promocoes-por-tempo-limitado.md).

Com ela descartada, **esta premissa caiu**: hoje não há decisão aceita que rompa o "100%
estático". Isso não reabre o ADR-0009 — a migração se justifica pelo SEO sozinho, como dito
acima —, mas o argumento "já estava rompido" não vale mais como apoio. O que permanece é a
**capacidade**: no Next, um proxy desse tipo é um **Route Handler** nativo, sem `vercel dev`
à parte, se e quando a v1.4 decidir precisar dele.

## Decisão

### D1 — Next.js, App Router

Pages Router está excluído: é o modelo legado, não tem Server Components nem
*intercepting routes* (que D5 usa), e **proíbe import de CSS global fora do `_app`** — o
projeto tem **15** imports de `.css` dentro de componentes.

### D2 — SSG por padrão; **sem** `output: "export"`

O app roda como aplicação Next na Vercel, não como export estático puro. Na v1.2 o dado ainda
vem de [`src/data/products.ts`](../../src/data/products.ts), então o build gera HTML estático
de qualquer forma — a diferença é que **não fechamos a porta**: ISR, Route Handlers e Server
Actions ficam disponíveis na v1.3/v1.4 **sem uma segunda migração**. Custo aceito: mais
acoplamento à Vercel (ver Consequências).

### D3 — Rotas

| Rota | Renderização | Indexável |
|---|---|---|
| `/` (catálogo) | SSG — todos os produtos no HTML | sim |
| `/buques`, `/buques-cetim`, `/cestas`, `/doces` | SSG — lista da categoria (D10) | sim |
| `/produto/[slug]` | SSG via `generateStaticParams` | sim |
| `/carrinho` | client, interceptada (D5) | `noindex` |
| `/checkout` | client | `noindex` |

### D4 — Slug estável, e `?item=` não morre

`Product` ganha um campo **`slug` explícito e imutável** (ex.: `"buque-3-rosas-vermelhas-importadas"`).
**Não** derivar do `name` em runtime: nome é texto de vitrine e muda; URL indexada não pode.

Links `?item=<id>` já compartilhados no WhatsApp recebem **redirect 301** para o slug
correspondente — o mapa `id → slug` já existe em `products.ts`. Link compartilhado é ativo do
negócio; nenhum pode virar 404.

### D5 — O diálogo vira Intercepting Route; `overlayHistory.ts` é **deletado**

Esta é a decisão central da migração.

Hoje o diálogo é um overlay que **finge ser navegação**: `pushState({ overlay: true })` em
[`overlayHistory.ts`](../../src/overlayHistory.ts) + listeners de `popstate` espalhados por
[`App.tsx`](../../src/App.tsx), [`CartContext.tsx`](../../src/context/CartContext.tsx) e
[`ExtrasDialog.tsx`](../../src/components/ExtrasDialog.tsx). É engenhoso — e é o **maior
risco** da migração, porque o App Router também guarda estado interno em
`window.history.state`. Portar o truque seria disputar território com o roteador.

Em vez disso, ele é substituído pelo recurso nativo feito exatamente para este caso —
**Parallel + Intercepting Routes** (slot `@modal` + segmento `(.)produto/[slug]`):

- clique no card → URL vira `/produto/<slug>`, renderizado **como modal sobre o catálogo**
  (comportamento visual idêntico ao de hoje);
- acesso direto, reload ou crawler → **página inteira** de produto, estática e indexável;
- **o "voltar" do celular passa a ser navegação real do router** — sem `pushState` manual,
  sem `popstate`, sem `history.state.overlay`.

Mesmo tratamento para o carrinho (`/carrinho`, interceptado → drawer). O checkout, que já é
view de tela cheia (`view === "checkout"` em `App.tsx`), vira rota real `/checkout`.

**Resultado: `src/overlayHistory.ts` deixa de existir** — o maior risco técnico vira uma
deleção de código, não uma reescrita.

### D6 — Lightbox: o único overlay que permanece client

O zoom da imagem ([`ImageLightbox.tsx`](../../src/components/ImageLightbox.tsx)) é
modal-sobre-modal; virar rota é desproporcional. Continua overlay client, **e mantém a
integração com o "voltar"** — tentar fechar o zoom com a seta do telefone é o comportamento
que o usuário espera, e não será sacrificado pela migração.

**Regra obrigatória:** o `pushState` precisa **preservar** o state do Next —
`{ ...window.history.state, zoom: true }` — nunca sobrescrevê-lo como hoje
([`ExtrasDialog.tsx:216`](../../src/components/ExtrasDialog.tsx)). Sobrescrever apaga a
árvore de rotas interna do App Router e quebra o back/forward do **roteador inteiro**, não só
o do lightbox. É o único ponto do código onde ainda tocamos `history` na mão — por isso a
regra vira item de revisão de PR.

**Verificação obrigatória em QA:** abrir produto → zoom → "voltar" fecha **só** o zoom
(diálogo permanece) → "voltar" de novo fecha o diálogo e volta ao catálogo. Em iOS Safari
**e** Chrome Android.

### D7 — `next/image` em toda mídia

Substitui `<img>` em `ProductCard`, `ExtrasDialog` (mídia principal + carrosséis de plaquinha
e balão) e `ImageLightbox`. Traz AVIF/WebP, `srcset` e dimensionamento automáticos.
**Revisa o [ADR-0007](0007-carregamento-de-imagens.md)** — seu baseline (`loading="lazy"`
nativo, sem lib nova) fica absorvido pelo framework — e **fecha o card #14** da v1.1.

### D8 — SEO técnico

- **Metadata API** em `app/layout.tsx` substitui as tags de `public/index.html`.
- **`generateMetadata()` por produto**: `title`, `description` e **OG com a foto do produto**
  — resolve o defeito 3 do Contexto.
- **`app/sitemap.ts`** e **`app/robots.ts`** gerados.
- **JSON-LD**: `Product` (com `offers` e preço) nas páginas de produto; `LocalBusiness` no
  layout. É também o insumo estruturado que o Google Merchant Center vai exigir na v1.5.

### D9 — Filtros: princípio mantido, mecanismo trocado

O [ADR-0001](0001-filtros-na-url.md) continua valendo no que importa: filtro é **estado de
navegação**, mora na **query string**, em tokens PT-BR, canônica e auto-limpante. Muda só a
mecânica: `URLSearchParams` + `history.replaceState` na mão → **`useSearchParams()`** +
`router.replace(url, { scroll: false })`.

**Restrição crítica:** `useSearchParams()` empurra a rota para renderização dinâmica. Para `/`
continuar SSG — que é o ponto da migração — o consumo dos params fica **dentro de um Client
Component sob `<Suspense>`**, e a página renderiza **todos os produtos** no HTML estático.
Numa URL filtrada, a lista completa aparece por um instante antes de o filtro aplicar no
cliente: comportamento idêntico ao de hoje (CSR) e irrelevante para o crawler, que vê os 40
produtos.

### D10 — Categorias como rotas indexáveis

`/buques`, `/buques-cetim`, `/cestas`, `/doces` viram rotas SSG que renderizam a lista já
filtrada **no servidor**, cada uma com `<h1>`, `title` e `description` próprios. É o que
permite ranquear em "buquê de rosas <cidade>" em vez de depender só da home.

**Efeito sobre o [ADR-0001](0001-filtros-na-url.md):** `categoria` **deixa de ser query param
e vira segmento de rota**. Os demais filtros continuam na query. A régua:

| Dimensão | Onde mora | Por quê |
|---|---|---|
| `categoria` | **segmento de rota** (`/buques`) | é um *lugar*: tem página, título e intenção de busca próprios |
| `preco`, `ordem`, `q` | query string (como hoje) | são *refinamentos de uma vista*: mesmo conteúdo, outra apresentação — sem valor de SEO |

**Regra de URL canônica** — evita que o Google veja o mesmo conteúdo em endereços diferentes
e divida o sinal entre eles:

1. `/`, as quatro categorias e `/produto/<slug>` são **canônicas de si mesmas**.
2. `?categoria=<x>` na home → **301 para `/<x>`**. O duplicado é eliminado na origem, não
   apenas sinalizado — redirect é **diretiva**, `canonical` é só **dica** que o Google pode
   ignorar. Mesmo mecanismo do 301 de `?item=` (D4).
3. `?preco=`, `?ordem=`, `?q=` **não criam URL nova aos olhos do Google**: são consumidos no
   cliente sobre HTML estático, então toda variante serve o **mesmo arquivo**, que declara
   `canonical` da rota sem query. Isso não exige código — exige **não** emitir canonical
   dinâmico (que forçaria render dinâmico e derrubaria o SSG, contra D9).
4. `sitemap.ts` lista **apenas** canônicas: `/`, as quatro categorias e os produtos. Nenhuma
   variante com query.
5. Os chips de categoria da `FilterBar` viram `<Link href="/buques">` — **navegação**, não
   mudança de estado. Os demais controles seguem escrevendo query.

Efeito colateral bem-vindo: o [ADR-0007](0007-carregamento-de-imagens.md) previa "segmentação
por categoria" como dívida futura para quando a grade única pesasse. As rotas de categoria
entregam isso de graça — cada rota renderiza só os seus produtos.

## Consequências

**Positivas**
- Conteúdo no HTML: produto indexável, com nome, descrição e preço no código-fonte.
- **Preview de link por produto no WhatsApp** — ganho direto no canal principal do negócio.
- `next/image`: menos bytes, LCP melhor, Índice de qualidade do Ads melhor → CPC menor.
- **Menos código de risco**: `overlayHistory.ts` deletado e três listeners de `popstate`
  removidos.
- Sai do CRA: TypeScript, React e toolchain voltam a acompanhar as versões correntes.
- Infra pronta para v1.3–v1.5 (inclusive um eventual `/api/frete` na v1.4) sem outra migração.

**Negativas / custos**
- Modelo mental novo: Server vs. Client Components e o **cache do App Router** — a maior
  fonte de bug e confusão do framework.
- Mais acoplamento à Vercel (D2). Aceito: v1.4/v1.5 exigem servidor de qualquer forma.
- O runtime do App Router é maior que os 215 KB atuais **se tudo virar client**; o ganho
  depende de manter Server Components de verdade.
- Todo o CSS de mídia (`card__img-wrap`, `object-fit`, aspect ratios — 2.368 linhas de CSS)
  precisa ser reconferido contra o wrapper do `next/image`.
- Upgrade React 18.2 → 19 embutido: sem bloqueadores detectados, mas é superfície de regressão.
- Janela em que a v1.1 segue em produção: hotfix precisa ser aplicado nas duas bases
  (mitigação em [escopo-v1.2.md](../escopo-v1.2.md)).

## Alternativas consideradas

- **Vite + React.** Resolve o "CRA descontinuado" em poucas horas, sem risco e sem invalidar
  ADR nenhum. **Rejeitada:** não entrega SSR/SSG e portanto não resolve **nenhum** dos três
  defeitos de SEO — que são o objetivo da versão.
- **Ficar no CRA + serviço de prerender para bots.** Mantém duas verdades (HTML pro robô,
  SPA pro humano), custo recorrente e fragilidade perante mudança de política do Google.
  Rejeitada.
- **Next com `output: "export"`.** Mantém deploy 100% estático e portável. Rejeitada por D2:
  fecharia a porta de ISR/Route Handlers e obrigaria uma segunda migração na v1.3/v1.4.
- **Pages Router.** Curva menor. Rejeitada: legado, sem intercepting routes (D5), e quebra os
  15 imports de CSS global.
- **Astro.** Ótimo para conteúdo estático. Rejeitada: o app é fortemente interativo (carrinho,
  diálogo, checkout) e o destino é transacional — as "ilhas" seriam a aplicação inteira.
- **Portar `overlayHistory.ts` como está.** Rejeitada por D5: manteria a colisão com o
  `history.state` do router e desperdiçaria a chance de ter rotas indexáveis de produto.

## Notas de implementação

- **Ordem inegociável:** scaffold → mover `src/` → `app/layout.tsx` com a metadata do
  `index.html` → `app/page.tsx` funcionando com tudo `"use client"` → **build verde + E2E
  verdes** → só então refinar (server/client split, `next/image`, intercepting routes,
  JSON-LD). Lift-and-shift primeiro; otimização depois.
- **E2E antes de tudo** (Playwright), escritos **contra o app CRA atual**: filtro→URL,
  `?item=` reabre no reload, **"voltar" fecha overlay**, carrinho→checkout→URL do `wa.me`,
  banner LGPD recusado ⇒ nenhum script de terceiro. São o **contrato de aceite** da migração.
- **`useFilter`:** hoje lê `window.location.search` no *initializer* do `useState`
  ([`useFilter.ts:33`](../../src/hooks/useFilter.ts)) — mismatch garantido na hidratação.
  Migrar para `useSearchParams` sob `<Suspense>` (D9).
- **Env:** `REACT_APP_FB_PIXEL_ID` → `NEXT_PUBLIC_FB_PIXEL_ID`; `REACT_APP_GADS_SEND_TO` →
  `NEXT_PUBLIC_GADS_SEND_TO`. Reconfigurar na Vercel (Production **e** Preview) e **refazer o
  deploy** — ambos são inlinados no build.
- **Analytics:** [`metaPixel.ts`](../../src/lib/analytics/metaPixel.ts) e
  [`googleAds.ts`](../../src/lib/analytics/googleAds.ts) injetam script à mão em
  `document.head`; seguem funcionando em client components. Avaliar `next/script` com
  `strategy="afterInteractive"`. O opt-in dos ADR-0003/0008 **não muda**.
- **`vercel.json`:** o header de cache de `/vids/(.*)` migra para `headers()` no `next.config`.
- **`products.ts` congelado** durante a janela: idêntico byte a byte nas duas bases, para
  hotfix de catálogo aplicar limpo (`git checkout main -- src/data/products.ts`).
- **Baseline antes de começar:** Lighthouse/PageSpeed em produção (LCP, CLS, TBT, peso) +
  print do Search Console. Sem número de "antes", não há como provar o ganho.
- **Testes:** `react-scripts test` sai; entra **Vitest**. Os dois arquivos existentes são de
  funções puras e passam sem alteração.
- **QA obrigatório** nos aparelhos de [aparelhos-suportados.md](../aparelhos-suportados.md),
  com foco no "voltar" em iOS Safari e Chrome Android.
- **Rollback:** promoção `main → production` só com permissão humana
  ([branches-e-deploy.md](../branches-e-deploy.md)); o deploy anterior da Vercel volta em um
  clique pelo painel.

## Pontos resolvidos na redação (2026-08-25)

Registrados aqui porque foram decididos **depois** do primeiro rascunho — o texto acima já
reflete todos.

- **D10 — confirmado.** Categorias viram rotas indexáveis, com a regra de canônica acima.
  Consequência: `categoria` sai da query e vira rota, revisando o [ADR-0001](0001-filtros-na-url.md).
- **D6 — confirmado.** O lightbox mantém a integração com o "voltar": fechar overlay com a
  seta do telefone é comportamento esperado e não se sacrifica por conveniência de migração.
- **[ADR-0007](0007-carregamento-de-imagens.md) — revisado, não substituído.** O princípio
  (imagem de conteúdo nasce adiada) continua; o `next/image` passa a ser o mecanismo.
- **Frete por distância — decisão descartada em 2026-11-02.** Vivia como "ADR-0006" na
  branch `feat/frete-distancia`, fora da `main`, esperando a v1.4. A feature foi desenhada
  muito antes da hora de implementar e envelheceu: a branch foi apagada sem merge (commit
  preservado na tag local `arquivo/frete-distancia-obsoleto`). **A v1.4 abre sem decisão de
  frete** e precisa de um ADR novo — não é retomar aquele. O número 0006 foi reaproveitado
  por [Promoções por tempo limitado](0006-promocoes-por-tempo-limitado.md) em 2026-10-23;
  referências a "ADR-0006" em commits ou docs anteriores a essa data falam de frete, não de
  promoções.

## Adendo — auditoria de 2026-08-27

Auditoria em duas camadas: (a) toda afirmação factual deste ADR sobre o código foi conferida
contra a `main` — **13 exatas, 2 imprecisões**, anotadas abaixo; (b) as decisões D1–D10 foram
revisadas em mérito — **todas mantidas**, com três pontos do D5 que o texto original não
especificava, fechados aqui. O texto acima permanece como mergeado; este adendo é a camada
de correção, no mesmo padrão das revisões que este ADR aplicou aos ADRs 0001/0004/0007.

### Correções factuais

- **D4, "o mapa `id → slug` já existe em `products.ts`"** — impreciso: não existe campo
  `slug` no arquivo (verificado; zero ocorrências). O que existe é o array com `id`; o mapa
  passa a existir quando o campo for criado, e aí sim os 301 saem dele. A intenção da frase
  está correta; a letra, não.
- **Contagens de produtos** — este ADR cita "40"; outros docs, "42". Contagem real na
  auditoria: **39** (campo `category:`, obrigatório, 1× por produto). O catálogo muda com
  commits; nenhum doc deve citar o número como fixo — a fonte é `products.ts`.

### D5 — três pontos que o texto não fechava, fechados agora

**1. Trocar de item dentro do diálogo (swipe/setas) usa `router.replace`, não `router.push`.**
Hoje o swipe usa `replaceState` de propósito ([`App.tsx:55`](../../src/App.tsx#L55)): trocar
de item **não empilha histórico**, e o "voltar" fecha o diálogo em vez de desfazer swipes.
Com `router.push`, cada swipe viraria uma entrada de histórico — regressão de paridade.
Portanto: navegação entre itens dentro da rota interceptada é `router.replace` para o
`/produto/<slug>` seguinte, mantendo o modal. Comportamento de `replace` sobre intercepting
route é área pouco documentada do Next → **caso obrigatório nos E2E** (item 1 do escopo):
*abrir produto do catálogo → trocar de item 2× (swipe/seta) → "voltar" fecha o diálogo e
volta ao catálogo (não desfaz as trocas)*.

**2. Os filtros acompanham a navegação para `/produto/[slug]` como query string.**
Decidido em 2026-08-27, após as alternativas terem sido postas. Ao abrir um produto a partir
do catálogo filtrado, a query de refinamento vai junto:
`/produto/buque-3-girassois?preco=ate-100`. É o que preserva a **régua de paridade** do
[escopo-v1.2.md](../escopo-v1.2.md): hoje, reload com produto aberto e filtro ativo reabre o
diálogo navegando **a lista filtrada** (filtros estão na URL); descartar a query no clique
guardaria a lista em memória React, que evapora no reload — regressão silenciosa. Também é
coerente com o princípio do [ADR-0001](0001-filtros-na-url.md): estado de navegação mora na
URL. Mesmo padrão do `&list=` do YouTube e dos params de busca do Airbnb em página de anúncio.

**Efeito sobre a regra de canônica (D10), agora explícito para rotas de produto:** o item 3
da regra se estende a `/produto/[slug]` — variantes com `?preco=`/`?ordem=`/`?q=` servem o
mesmo HTML estático, que declara `canonical` da rota limpa; os `<a href>` renderizados no
servidor são limpos (a query entra só na navegação client-side); o sitemap segue listando só
canônicas. Nada disso é indexado com query.

**3. Mecânica dos 301 de `?item=` (D4) e `?categoria=` (D10) — decisão fica na execução.**
Duas implementações possíveis: `redirects()` no `next.config` **gerado** de `products.ts`
(uma regra por produto, com `has` de query) ou middleware único que consulta o mapa. Ambas
atendem; a escolha é do item 6 do escopo, na implementação — registrada aqui apenas para o
executor não descobrir o problema na hora.

## Adendo 2 — decisões de 2026-09-16

Segunda camada de correção/decisão, no mesmo padrão do adendo de 2026-08-27: **o texto acima
permanece como está**. Este adendo registra sete decisões já tomadas e confirmadas em
2026-09-16 — a principal delas **revisa o D5** — com o porquê, o que muda em relação ao que o
ADR dizia e as alternativas consideradas. Toda afirmação sobre o código foi conferida contra a
`main` na redação.

### A — D5 revisado: acesso direto a `/produto/[slug]` abre **o produto**

O D5 dizia: *"acesso direto, reload ou crawler → **página inteira** de produto"*. A frase
ficava ambígua sobre **o que** essa página mostra. Fica decidido: mostra **o produto**.

**Por quê.** O link de produto é o **principal ativo de compartilhamento** do negócio — o
cliente manda o buquê para alguém pelo WhatsApp. O preview dinâmico de OG (D8) perde o sentido
se o link, ao ser aberto, não entregar o produto pronto para comprar.

**Desenho decidido.** A página `/produto/[slug]` é **estática (SSG)** e o seu conteúdo
principal é o produto, renderizado com o **mesmo componente `ExtrasDialog`, em "modo página"**:

- **Mesma aparência.** No celular o diálogo já ocupa a tela inteira menos a margem de 16px
  (`.bed` usa `max-width: calc(100vw - 32px)` e `max-height: calc(100dvh - 32px …)` —
  [`ExtrasDialog.css`](../../src/components/ExtrasDialog.css)), então "modo página" não é uma
  segunda UI: é o mesmo diálogo sem catálogo atrás.
- **Setas/swipe** navegam a lista definida pela query (ver decisão B).
- **O "X" leva ao catálogo:** `<Link>` para `/<categoria>` se a query trouxer categoria,
  senão para `/`.
- **O catálogo NÃO é renderizado atrás no HTML.**
- **Navegação suave a partir do catálogo continua sendo a rota interceptada** (modal sobre o
  catálogo vivo), exatamente como o D5 já dizia.

O **layout visual** da página já foi definido pelo time; este ADR registra o **comportamento**,
não o visual.

**Alternativas rejeitadas**

- **"Catálogo + diálogo aberto no HTML estático".** Geraria uma URL por produto (o número sai
  de [`products.ts`](../../src/data/products.ts), não deste doc) com **a grade inteira
  idêntica** e só o diálogo diferente. O Google agrupa páginas quase idênticas e escolhe uma
  canônica: o risco real é **indexar só uma delas** — o oposto do objetivo da versão. Além
  disso, o LCP de cada página de produto passaria a carregar a grade inteira, contra o
  critério de aceite de LCP do [escopo-v1.2.md](../escopo-v1.2.md).
- **"Híbrido".** HTML só com o produto e o catálogo montado no cliente, atrás do diálogo,
  depois da hidratação. Código extra cujo efeito só aparece no desktop. Descartado.

**Mudanças de comportamento em relação a hoje — documentadas e aceitas em 2026-09-16**

1. **O "voltar" do navegador, a partir de um link compartilhado, volta para onde o cliente
   veio** (ex.: o WhatsApp). Hoje [`App.tsx`](../../src/App.tsx) tem um efeito de mount que,
   ao ler `?item=` válido, chama `pushOverlayOnce()`
   ([`overlayHistory.ts`](../../src/overlayHistory.ts)) e **segura o cliente no site**. Isso
   some: o critério de aceite da v1.2 proíbe `pushState` manual fora do lightbox. O **"X"**
   assume o papel de levar ao catálogo.
2. **`?item=<id>` vira `/produto/<slug>`** (301 do D4). O link antigo continua funcionando.
3. **No desktop, o catálogo não aparece atrás do produto** em acesso direto.

**Incerteza registrada.** Swipe em modo página usa `router.replace` para o próximo
`/produto/<slug>`. A partir de uma página carregada direto (não interceptada), esse `replace`
pode renderizar o **modal interceptado por cima** da página de produto. **Fallback escrito:**
em modo página, setas/swipe navegam com `<Link replace>` para a **página inteira** do vizinho
(SSG + prefetch = rápido, sem modal). A verificação é item do checklist do card **B8**
([seo.md](../seo.md)) — ver decisão C.

### B — `categoria` acompanha a navegação para `/produto/[slug]`

O **adendo 1, ponto 2** decidiu que os filtros vão como query na navegação para a rota de
produto, para o swipe percorrer a lista filtrada. Só que o **D10 tirou `categoria` da query**,
e o `pathname` dentro de uma rota interceptada já é o **do produto**, não o da página de baixo.
Logo, quem abre um produto a partir de `/buques` chegaria a `/produto/x?ordem=nome` — e o modal
não teria como saber qual é a lista.

**Decisão:** `categoria` viaja na query **só na URL de produto** —
`/produto/<slug>?categoria=buques&ordem=nome`.

**Refinamento do D10** (não revogação): a regra *"categoria é rota"* vale para as **páginas de
lista**; na **URL de produto**, `categoria` é **contexto de navegação**, igual a `ordem` e `q`.

**Consequências**

- O **301 de `?categoria=`** (regra 2 do D10) vale **apenas para a home `/`**. Em
  `/produto/[slug]` a query é **aceita e ignorada pela canônica** (regra 3: canonical é a rota
  limpa).
- Em rotas de categoria (`/buques?categoria=cestas`), **o segmento vence** e a auto-limpeza do
  [ADR-0001](0001-filtros-na-url.md) remove o param da query.
- `parseFilters`/`serializeFilters` em [`filterParams.ts`](../../src/hooks/filterParams.ts)
  **continuam conhecendo `categoria`** — não é removido no lift-and-shift.

**Alternativa considerada:** interceptar dentro de cada rota de categoria
(`app/[categoria]/@modal/(..)produto/[slug]`) e ler a categoria por `useParams`. **Rejeitada:**
duplica a rota do modal para resolver o que um param resolve.

### C — Mapa de transições de histórico e verificações do card B8

Hoje [`overlayHistory.ts`](../../src/overlayHistory.ts) garante profundidade **um**: a entrada
`{ overlay: true }` é **reaproveitada** entre extras → carrinho → checkout, e o "voltar" sempre
volta ao catálogo. O ADR não dizia como isso se traduz em rotas. **Decisão — tabela:**

| Transição | Operação | Por quê |
|---|---|---|
| catálogo → produto (clique no card) | `push` (`<Link>`) | entra uma camada |
| produto → produto (swipe/setas) | `replace` | adendo 1, ponto 1 |
| produto → carrinho (após "Adicionar") | `replace` | hoje o cart reusa a entrada do diálogo |
| carrinho aberto pelo FAB (do catálogo) | `push` | entra uma camada |
| carrinho → checkout ("Finalizar") | `replace` | hoje reusa a entrada; voltar do checkout cai no catálogo |
| fechar qualquer overlay (X / fora / Esc / "voltar") | `router.back()` | navegação nativa |
| X em **modo página** (acesso direto) | `push` para o catálogo | não há entrada anterior no site |

**Acesso direto a `/carrinho` (decidido):** renderiza **o catálogo com o drawer aberto**. A
rota é `noindex` (D3), então não há custo de SEO nem de duplicidade; sem persistência do
carrinho o drawer aparece **vazio**, igual a hoje após reload. Se a implementação mostrar que
isso não é viável com o slot `@modal`, o **fallback é `redirect('/')`**, registrado no PR.

**Acesso direto a `/checkout` com carrinho vazio:** mesmo comportamento que hoje ao abrir o
checkout sem itens, se existir; senão, `redirect` para `/`. A escolha é **do executor** e fica
registrada no PR.

**Verificações obrigatórias, como PRIMEIROS itens do checklist do card B8.** Um spike separado
foi considerado e **dispensado** em 2026-09-16; em vez dele, cada verificação carrega o seu
fallback:

1. **Swipe no modal via `router.replace` mantém o modal aberto.** Fallback: `<Link replace>`
   para a página inteira.
2. **`/carrinho` (modal) → `/checkout` fecha o drawer.** Em parallel routes, a navegação suave
   **mantém o slot que não casou com a URL**; o slot `@modal` precisa se fechar lendo o
   `pathname` (ou `useSelectedLayoutSegment`). Fallback: fechar via `router.back()` antes de
   navegar.
3. **"Voltar" do checkout cai no catálogo**, não no drawer (consequência do `replace`).
4. **Swipe a partir de página carregada direto** (ver a incerteza da decisão A).

### D — Hidratação: regra e lista completa

`"use client"` marca **o que vai para o bundle**; **não** significa "renderiza só no navegador".
Na build, o Next executa componentes client **no servidor** para gerar HTML; no navegador, o
React hidrata **assumindo saída idêntica**. Divergência de **estrutura/texto** → re-render no
cliente com erro no console. Divergência de **ATRIBUTO** → **não há garantia de correção**: o
DOM fica com o valor do servidor e nada depois corrige — e em build de produção isso é
**silencioso**.

**Regra (item de revisão de PR):** estado que vem do navegador (URL, storage, relógio,
viewport) **nunca** é lido no *initializer* do `useState`; é **semeado em `useEffect`** ou lido
via `useSyncExternalStore` com `getServerSnapshot`.

**Casos conhecidos no código:**

- [`useFilter.ts:33`](../../src/hooks/useFilter.ts) — `window.location` no initializer (já
  citado no ADR; **quebra a build**).
- [`useConsent.ts:21`](../../src/hooks/useConsent.ts) — `localStorage` no initializer. O HTML
  sai **com o banner**, e quem já consentiu hidrata **sem ele**: pisca + erro no console.
- [`Checkout.tsx:147-148`](../../src/components/Checkout.tsx) — `minData`/`maxData` no
  initializer. Com SSG, o HTML de `/checkout` carrega **o dia da BUILD** no `min`/`max` do input
  de data; por ser **atributo**, o DOM mantém o valor da build. Consequência: **datas passadas
  selecionáveis** e, **30 dias após a build, nenhuma data aceita** — checkout travado, sem erro
  visível. Render por request **não resolve** (o relógio do servidor é UTC). Correção **só no
  cliente**.
- **Card #48** (persistência do carrinho): nasce **já na forma correta** — estado inicial
  vazio, semeado em efeito.

**Critério de aceite novo** (registrado no escopo pelo PR seguinte): **zero erros de hidratação
no console** nos 5 fluxos **+** asserção explícita no E2E, com `page.clock` fixado, de que o
`min` do input de data em `/checkout` é a **data do relógio** — divergência de atributo **não**
aparece no console em produção.

### E — Mecânica dos 301: decidida

Fecha o **ponto 3 do adendo 1**: **`redirects()` no `next.config`**, **gerado de
[`products.ts`](../../src/data/products.ts)** — uma regra por produto com `has` de query
`item`, mais a regra de `?categoria=` na home.

**Middleware rejeitado:** custo por request, código de runtime, e API que **mudou de nome** em
versão recente do Next.

**Verificação obrigatória (teste):**

- `/?item=40&ordem=nome` → `/produto/<slug>?ordem=nome`, com **`item` NÃO sobrevivendo** ao
  destino;
- `/?categoria=buques&q=rosa` → `/buques?q=rosa`.

### F — D8: JSON-LD com variantes

Produtos com `variants` ([ADR-0005](0005-variantes-de-produto.md)) usam **`AggregateOffer`**
(`lowPrice`, `highPrice`, `offerCount`), **não** `Offer` com preço único. `availability` deriva
de `inStock`.

### G — Lift-and-shift: pequenos pontos verificados no código

- [`Header.tsx:8`](../../src/components/Header.tsx) e `:13` usam **`process.env.PUBLIC_URL`**,
  que **não existe no Next** (vira `undefined/images/…`). O `%PUBLIC_URL%` do `index.html` some
  junto com o arquivo, substituído pelo layout.
- As Notas de implementação **"`products.ts` congelado"** e **"Rollback"** rodam na branch
  **`next`** ([branches-e-deploy.md](../branches-e-deploy.md)): é lá que o
  `git checkout main -- src/data/products.ts` é executado durante a janela, e é de lá que o
  caminho até `production` passa (PR `next → main`, depois `main → production` com permissão
  humana).

## Adendo 3 — decisões de 2026-12-25

Terceira camada, no mesmo padrão dos adendos anteriores: **o texto acima permanece como está**.
Entre o adendo 2 (2026-09-16) e hoje, a base CRA ganhou promoções por tempo limitado
([ADR-0006](0006-promocoes-por-tempo-limitado.md)) e uma quinta categoria de produto, `misc`.
Nenhuma das duas existia quando as rotas e o HTML estático foram desenhados. Este adendo fecha as
três lacunas que sobraram (A, B e C) e corrige uma verificação do adendo 2 (D). Toda afirmação sobre o código foi conferida contra a `main` na redação.

### A — Durante a janela, `products.ts` só muda em `main`; o `slug` nasce lá

Ajusta o **D4** e a nota **"`products.ts` congelado"** (adendo 2, G).

**O problema.** O campo `slug` (D4) estava previsto para nascer na branch `next`, junto com a rota de
produto. Mas a sincronização de catálogo é `git checkout main -- src/data/products.ts`, que troca o
**arquivo inteiro** pelo da `main`. A primeira atualização de catálogo durante a janela apagaria
todos os slugs.

**Decisão.**

1. Enquanto a janela existir, [`products.ts`](../../src/data/products.ts) é editado **só em `main`**.
   Na `next` ele só entra pela sincronização.
2. O campo `slug` entra em `main`, **antes do scaffold** (card #63), preenchido em todos os produtos.
   No CRA ele não é usado por nenhuma tela.
3. `slug` é **obrigatório** no tipo `Product`: produto novo sem slug não compila. Um teste em `main`
   garante que os slugs são únicos e só têm letras minúsculas sem acento, números e hífen.
4. O slug passa a ser **imutável** quando a primeira versão com `/produto/<slug>` chegar à
   `production`. Antes disso, corrigir um slug não quebra link de ninguém.

**Alternativas rejeitadas**

- **`slug` só na `next`, reaplicado à mão a cada sincronização.** Troca um comando por uma junção
  manual em todo hotfix de catálogo, e o erro só aparece quando a rota some.
- **Mapa `id → slug` em arquivo separado, na `next`.** Sobrevive à sincronização, mas divide o
  produto em dois lugares, e o produto novo sem slug só falharia na `next`, longe de quem o criou.

### B — Promoção: o HTML estático leva o preço cheio, o navegador aplica o desconto

Ajusta o **D8** (preço no JSON-LD e na metadata) e estende a **regra de hidratação** (adendo 2, D)
ao relógio da promoção.

**O problema.** `todayISO()` é lido **durante o render**: no
[`useFilter`](../../src/hooks/useFilter.ts), que ordena promoção na frente, e, pelo valor padrão do
parâmetro `today`, em `ProductCard`, `PromoBanner`, `CartDrawer`, `ExtrasDialog` e no resumo do
`Checkout`. No CRA isso roda sempre no navegador. Sob SSG, o render acontece na **build**, com a data
e o fuso do servidor. Uma promoção que vence depois do deploy continuaria no HTML, na ordem da
grade, na metadata e no JSON-LD **até o próximo deploy**, anunciando um preço que o carrinho não
cobra. E quem abrisse a página depois do vencimento cairia em erro de hidratação.

**Decisão.**

1. **HTML estático, metadata e JSON-LD usam o preço cheio** (`product.price`, ou os preços das
   variantes) e a imagem do produto, como se não houvesse promoção. Nada gerado na build chama
   `activePromo` com a data da build.
2. **No navegador, "hoje" vem de uma leitura só**, com `useSyncExternalStore` e `getServerSnapshot`
   (adendo 2, D), feita num ponto único e repassada aos componentes. Durante a hidratação ainda não
   há data, e sem data não há promoção. Logo depois valem o preço promocional, a imagem da campanha,
   o selo, a faixa e a ordenação. O relógio continua sendo o do visitante, como no ADR-0006.
3. **Quem mostra e quem cobra usam a mesma data.** Vitrine, diálogo, total do carrinho, resumo do
   checkout, mensagem do WhatsApp e conversões recebem essa data, em vez de cada um chamar
   `todayISO()`. Com leituras separadas, uma página aberta na virada do dia mostraria o preço
   promocional e cobraria o cheio. A data é relida quando a aba volta ao primeiro plano, para uma aba
   esquecida aberta não vender com promoção vencida.
4. A mudança entra em **`main`, antes do scaffold**, pela decisão A e pela decisão 9 de
   [achados-pre-migracao.md](../achados-pre-migracao.md). No site atual o cliente não percebe nada:
   sem HTML pronto para hidratar, o React já lê a data na primeira renderização. Onde a leitura mora e
   como a data chega aos componentes fica com quem executar, registrado no PR.

**Custo aceito, só na base Next.** Com promoção ativa, na primeira carga o cliente vê o preço cheio
por um instante antes do desconto, e o produto pode mudar de posição na grade. É uma exceção à régua
de paridade, registrada no [escopo](../escopo-v1.2.md). O Google pode indexar só o preço cheio. O erro
possível passa a ser sempre anunciar **mais** do que se cobra, nunca menos.

**Divergência aceita na v1.2.** O Googlebot executa JavaScript (Contexto), então pode ver o preço
promocional na página e o cheio no JSON-LD da mesma página. Se a loja for ligar o Merchant Center, que
confere o preço da página, este ponto é reaberto antes.

**Alternativas rejeitadas**

- **Regenerar a página por tempo (ISR, `revalidate`).** O Google veria a promoção, mas o servidor
  teria que calcular o dia no fuso da loja, a página ainda poderia ser servida vencida até a próxima
  regeneração, e a regra do item 2 continuaria necessária. Se promoção virar rotina, é o caminho a
  reavaliar: o D2 deixou essa porta aberta.
- **Deploy diário agendado.** Mantém a promoção vencida no ar por até um dia e depende de uma
  automação externa que, se falhar, falha em silêncio.

### C — "Diversos" vira rota, como as outras categorias

Ajusta o **D3** e o **D10**. Onde eles listam quatro categorias, passam a ser **cinco**.

**O problema.** A categoria `misc`, com rótulo "Diversos", não existia no D10. Sem decisão, o chip dela
seria o único botão no meio de links, e `?categoria=misc` ficaria fora da regra do 301.

**Decisão.**

1. A rota é **`/diversos`**, SSG e indexável, com `<h1>`, `title` e `description` próprios, dentro do
   `sitemap.ts` e canônica de si mesma: o mesmo regime das outras quatro.
2. O token na URL é **`diversos`**, não `misc`, porque token de URL aqui é em PT-BR
   ([ADR-0001](0001-filtros-na-url.md)). Vale também para a query de contexto da URL de produto
   (adendo 2, B): `/produto/<slug>?categoria=diversos`.
3. **No código, o valor continua `misc`.** Um mapa de `Category` para token, declarado como
   `Record<Category, string>` em [`filterParams.ts`](../../src/hooks/filterParams.ts), ao lado do mapa
   de ordenação, faz a tradução. A lista de rotas sai **desse mapa**, e não do tipo, que não existe em
   runtime. Categoria nova sem token não compila, e com token ganha rota sem precisar de adendo.
4. **Link antigo com `misc` continua valendo.** A escrita usa só `diversos`; a leitura aceita os dois.
   - `/?categoria=misc` responde **301 para `/diversos`**.
   - `/?categoria=misc&item=<id>` responde **301 para o produto**, e a lista de navegação dele é a de
     Diversos. Para isso, em `redirects()`, as regras de `item` vêm **antes** das de `categoria`: na
     ordem inversa, o link cairia em `/diversos` sem abrir o produto. Vale para toda categoria e
     entra nas verificações da decisão D.

**Alternativas rejeitadas**

- **Sem rota, só com filtro na home.** Cria a exceção descrita acima e contradiz a regra 2 do D10.
- **Rota com `noindex`.** É uma página pequena, mas marcá-la à parte seria mais uma exceção para
  manter, sem ganho para quem compra.

### D — O 301 repassa a query; quem limpa a URL é a página

Ajusta a **verificação obrigatória** do adendo 2, E. O mecanismo decidido lá não muda.

**O problema.** A verificação exigia `item` **não sobrevivendo** ao destino do 301. O `redirects()` do
Next faz o contrário: [repassa ao destino a query do pedido](https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects).
`/?item=40&ordem=nome` chega como `/produto/<slug>?item=40&ordem=nome`, e o teste falharia.

**Decisão.**

1. O 301 só precisa levar ao **caminho** certo. A sobra na query é aceita.
2. A página reescreve a URL na forma canônica ao carregar, com a auto-limpeza que o
   [ADR-0001](0001-filtros-na-url.md) já tem e o D9 mantém: `item` sai sempre.
3. Na rota de categoria, **vale o caminho**: `categoria` na query é ignorada e sai da URL. Na URL de
   produto ela fica, como contexto de navegação (adendo 2, B).

Para o Google nada muda: a página declara `canonical` da rota limpa (D10).

**Verificação obrigatória (substitui a do adendo 2, E).** O caminho é conferido na resposta do 301, e a
URL final, depois que a página carrega:

| Pedido | Caminho do 301 | URL final |
|---|---|---|
| `/?item=40&ordem=nome` | `/produto/<slug>` | `/produto/<slug>?ordem=nome` |
| `/?categoria=buques&q=rosa` | `/buques` | `/buques?q=rosa` |
| `/?categoria=misc&item=<id>` | `/produto/<slug>` | `/produto/<slug>?categoria=diversos` |

**Alternativa rejeitada: middleware só para tirar o parâmetro.** O adendo 2, E, já o rejeitou pelo
custo por pedido, e aqui o ganho seria só de aparência.

## Adendo 4 — decisões de 2026-12-29

Mesmo padrão dos adendos anteriores: **o texto acima permanece como está**. A escolha de plaquinha e
balão, que era feita em `<select>` e carrosséis, passou a ser um popup com uma grade de fotos
([`SeletorDeAdicional.tsx`](../../src/components/SeletorDeAdicional.tsx)). Isso alcança o D6 e o D7.

### A — São duas as camadas que continuam client

Ajusta o **D6**.

**O problema.** O popup cobre o diálogo como o zoom, e o "voltar" do celular tem de fechar só ele.

**Decisão.** O zoom e o seletor de plaquinha e balão continuam overlays client, **com o mesmo
`pushState`** e a mesma regra de **preservar** o state:
`{ ...window.history.state, camada: true }`. A marca deixa de ser do zoom e vale para a camada que
estiver aberta, em [`ExtrasDialog.tsx`](../../src/components/ExtrasDialog.tsx). Continua sendo um
ponto só onde o diálogo toca `history` na mão. A verificação em QA do D6 vale também para o seletor.

### B — Os carrosséis não existem mais

Ajusta o **D7**.

**Decisão.** No lugar dos carrosséis de plaquinha e balão, o `next/image` vai na grade do seletor e
nas miniaturas dos botões que o abrem
([`BotaoDeAdicional.tsx`](../../src/components/BotaoDeAdicional.tsx)).

## Adendo 5 — decisões de 2026-12-30

Mesmo padrão dos adendos anteriores: **o texto acima permanece como está**. O contrato de URL dos testes
de ponta a ponta ([`urls.ts`](../../e2e/contrato/urls.ts)) precisa do endereço exato de cada tela, e
faltava fechar o que acontece com categoria, ordem e busca em três momentos: ao fechar o produto em modo
página, no carrinho e no checkout. Vale só para a migração: o site de hoje (CRA) não muda.

### A — O X do modo página devolve a lista com ordem e busca

Ajusta o **adendo 2, A**, em que o X levava só a `/<categoria>`.

**Decisão.** O X leva ao catálogo com a categoria, a ordem e a busca que estiverem na query do produto.
De `/produto/<slug>?categoria=buques&ordem=nome&q=rosa`, ele vai para `/buques?ordem=nome&q=rosa`. Sem
categoria na query, o caminho continua sendo `/`.

**Por quê.** A URL do produto já traz os três, e jogá-los fora perde a lista do cliente.

### B — No carrinho, os filtros acompanham na query

Ajusta o **adendo 2, B**, em que `categoria` ia na query **só** na URL de produto, e completa o
**adendo 2, C**, no acesso direto a `/carrinho`.

**Decisão.** O carrinho leva os três filtros na query, no mesmo formato da URL de produto:
`/carrinho?categoria=buques&ordem=nome`. Vale para quem chega pelo botão flutuante e para quem acabou de
adicionar um produto.

**Por quê.** É fácil abrir o carrinho só para ver o que já tem, e recarregar ali não pode limpar os
filtros sem querer.

**Consequências**

- No acesso direto e ao recarregar, a lista atrás do drawer é a da query. Sem query, é o catálogo inteiro.
- O drawer não aparece mais vazio ao recarregar, como dizia o adendo 2, C: o carrinho salvo volta depois
  da montagem ([ADR-0002](0002-estado-e-persistencia-do-carrinho.md), adendo de 2026-12-30). Só fica
  vazio quando não há nada salvo na aba.
- **Fechar o carrinho aberto por link direto** leva, com `push`, ao catálogo com a categoria, a ordem e a
  busca da query, igual ao X do modo página. O mapa do adendo 2, C previa `router.back()` para todo
  overlay, mas ali não há entrada anterior no site, e o "voltar" sairia dele. Quem abriu o carrinho dentro
  do site continua com `router.back()`. Como distinguir os dois casos, inclusive ao recarregar, é
  verificação do card B8.
- O fallback do adendo 2, C (`redirect('/')`), se for usado, tem de levar os filtros junto: sem isso,
  recarregar os limparia.
- `/carrinho` continua `noindex`, e a regra de canônica não muda. O 301 de `?categoria=` segue valendo só
  na home.

### C — O checkout tem endereço limpo

Completa o **adendo 2, C**.

**Decisão.** O checkout é sempre `/checkout`, sem filtro nenhum na query.

**Por quê.** Quem chegou ao checkout dificilmente quer continuar a lista de onde parou.

**Consequência para o "voltar".** O mapa de transições não muda: `carrinho → checkout` é `replace`, e o
"voltar" do checkout é o nativo. Ele cai na entrada anterior do histórico, que ainda pode ser o catálogo
filtrado. Isso não contradiz a decisão: ela tira os filtros da URL do checkout, e não manda apagar
histórico. Mexer nele na mão, com `pushState`, é o que o critério de aceite da
[v1.2](../escopo-v1.2.md) proíbe.
