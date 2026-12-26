# ADR-0001 — Estado dos filtros na URL

- **Status:** Aceito — 2026-06-01 · **revisado em 2026-08-25** por [ADR-0009](0009-migracao-nextjs.md)
- **Contexto do projeto:** SPA em Create React App (React 18.2, TS 4.9), **sem router** e **sem lib de estado**.

## Contexto

O estado da filtragem hoje vive em `useState` dentro de `src/hooks/useFilter.ts`. Como
`useState` local, ele:

- não sobrevive a reload (o cliente recarrega no celular e perde a seleção);
- não é compartilhável por link;
- não conversa com o botão "voltar" do celular;
- corre risco de ser percebido como "perdido" quando a UI muda (gaveta do carrinho,
  checkout em tela cheia).

A jornada é majoritariamente mobile e sujeita a interrupções.

## Decisão

Tratar o filtro como **estado de NAVEGAÇÃO** e guardá-lo na **query string da URL**
(`?categoria=buque&cor=vermelho`), via `URLSearchParams` + `history.replaceState`.

- `useFilter.ts` passa a ser a **única fonte** que lê de e escreve na URL.
- Usar **`replaceState`** (não `pushState`) nas mudanças de filtro — para **não** empilhar
  um item de histórico a cada clique e manter o "voltar" útil.
- **Não** adicionar router. A superfície de History API que tocamos é mínima e delimitada.

Modelo mental dos **três baldes** que rege todo o estado do app:

| Balde | Exemplo | Onde mora |
|---|---|---|
| UI efêmero | gaveta aberta/fechada | `useState` local |
| Navegação | filtros aplicados | **URL (`URLSearchParams`)** |
| Domínio persistente | carrinho | Context + persistência (ver ADR-0002) |

## Consequências

**Positivas**
- Sobrevive a reload; links compartilháveis; integra com o "voltar" do mobile.
- Desacopla o filtro do ciclo de vida de overlays — abrir gaveta ou ir pro checkout em
  tela cheia **não** afeta o filtro.
- Remove a restrição de "perda de estado" da decisão drawer-vs-tela-cheia.
- Zero dependência nova; zero camada de persistência extra para filtros.

**Negativas / custos**
- Precisamos serializar/desserializar filtros para a query string.
- Precisamos validar params inválidos/adulterados de forma defensiva (URL é editável pelo usuário).
- Sem router, gerenciamos `replaceState` na mão (escopo pequeno). **Não** há listener de
  `popstate` — ver "Notas de implementação".

## Alternativas consideradas

- **Subir o estado / Context:** resolve o compartilhamento, mas não dá URL compartilhável,
  sobrevivência a reload nem integração com o "voltar". Rejeitada.
- **`react-router-dom` + `useSearchParams`:** API mais limpa, mas adiciona dependência e um
  modelo de roteamento que um app de tela única + overlays não precisa. Rejeitada no v1;
  reavaliar se surgirem rotas reais (ex.: `/produto/:id`).

## Notas de implementação (2026-06-02)

- **Modelo (a) — espelho + sync:** o `useState` continua sendo a fonte do render;
  a URL é **semeada na inicialização** e **sincronizada via `replaceState`** a cada
  mudança. Evita o purismo "URL é a única fonte" (`useSyncExternalStore`) sem perder
  o compartilhamento/sobrevivência a reload.
- **Sem `popstate`:** como filtros só usam `replaceState` (nunca empilham histórico) e o
  `pushState` do checkout usa URL vazia (não mexe na query), nenhum `popstate` afeta os
  filtros. O listener seria YAGNI — cortado.
- **Tokens em PT-BR na URL** (`?categoria=`, `?preco=baixo|medio|alto`,
  `?ordem=menor-preco|maior-preco|nome`, `?q=`) por acessibilidade do link.
- **Auto-limpeza:** `serializeFilters` é canônica (omite defaults e tokens inválidos);
  no mount, `serialize(parse(url))` reescreve a URL sem lixo/params desconhecidos.
- **Núcleo puro testável:** `parseFilters`/`serializeFilters` em `src/hooks/filterParams.ts`,
  cobertos por `filterParams.test.ts`. O `useFilter` só os liga ao `window.location`.

## Revisão — 2026-08-25 ([ADR-0009](0009-migracao-nextjs.md))

A migração para Next.js **não invalida esta decisão** — invalida uma **premissa** dela.

**O que continua valendo (o essencial):**

- Filtro é **estado de navegação** e mora na **query string**.
- Tokens em **PT-BR** (`?categoria=`, `?preco=`, `?ordem=`, `?q=`).
- Serialização **canônica** (omite defaults) → auto-limpeza da URL.
- O modelo dos **três baldes** (UI efêmero / navegação / domínio persistente) segue regendo
  o estado do app.
- Núcleo puro em `filterParams.ts`, testado — **porta sem uma linha alterada**.

**O que muda:**

| Antes (CRA) | Depois (Next) |
|---|---|
| "**Não** adicionar router" | **Superado.** O framework traz roteador; deixou de ser escolha. |
| `URLSearchParams` + `history.replaceState` na mão | `useSearchParams()` + `router.replace(url, { scroll: false })` |
| `useState` semeado de `window.location.search` no *initializer* | Leitura via `useSearchParams` **dentro de `<Suspense>`** |
| "Sem listener de `popstate`" | Continua verdade para filtros — e agora também para os overlays (ver ADR-0004, revisado) |
| `categoria` como query param | **Segmento de rota** (`/buques`) — ADR-0009 D10. `preco`, `ordem` e `q` seguem na query. |

**Refinamento do balde "navegação":** a migração separa em dois o que este ADR tratava como
bloco único. `categoria` é um **lugar** — tem página, `<h1>`, título e intenção de busca
próprios, logo merece rota. `preco`/`ordem`/`q` são **refinamentos de uma vista** (mesmo
conteúdo, outra apresentação) e continuam na query, exatamente como decidido aqui. A régua
nova é curta: **se merece ser indexado separadamente, é rota; se não, é query.**

**Restrição nova:** `useSearchParams()` empurra a rota para renderização dinâmica. Como `/`
precisa continuar **SSG** (é o objetivo da v1.2), o consumo dos params fica num Client
Component sob `<Suspense>` e a página estática renderiza **todos** os produtos; o filtro
aplica após a hidratação — exatamente o que já acontece hoje em CSR.

**Alternativa reavaliada:** a rejeição de `react-router-dom` previa *"reavaliar se surgirem
rotas reais (ex.: `/produto/:id`)"*. **A condição se cumpriu** — por SEO, e com o roteador do
Next em vez de uma lib. Ver ADR-0009, D3/D4.

**Exceção registrada em 2026-09-16** ([ADR-0009](0009-migracao-nextjs.md), adendo 2, B): na URL
de produto, `categoria` segue na query como **contexto de navegação**.

## Adendo — 2026-12-25: filtro de preço removido

`?preco=` deixou de existir ([entrega 0001](../entregas/0001-correcoes-base-cra.md)). O `<select>`
de preço estava comentado e nenhum cliente produzia essa URL pela interface. Um link antigo com
`?preco=` abre o catálogo sem esse filtro: o parâmetro é desconhecido e sai da URL na
auto-limpeza.

Isto ajusta os tokens das "Notas de implementação" e da revisão de 2026-08-25, e vale também onde o
[ADR-0009](0009-migracao-nextjs.md) cita `?preco=`. A query viva passa a ser `categoria`, `ordem`,
`q` e `item`.
