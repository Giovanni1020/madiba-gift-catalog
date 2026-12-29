# Entrega 0002: slug dos produtos e data única da promoção

São os **itens 2a e 2b** do [`escopo-v1.2.md`](../escopo-v1.2.md), decididos no
[ADR-0009](../adr/0009-migracao-nextjs.md), adendo 3, A e B. O scaffold do Next (#63) só começa com os
dois em `main`. No site atual, o cliente não deve perceber nenhuma mudança.

```yaml
entrega: 0002
titulo: Slug dos produtos e data única da promoção, antes do scaffold
data: 2026-12-25
branch: feat/slug-e-data-da-promocao
base: main
card: "https://trello.com/c/STw4ZoIU"     # itens 2a e 2b do escopo-v1.2.md; destravam #63 e #65
paralelo: 5
revisao: opus
portao: merge
```

## 1. Itens

| # | Item | Tipo | Complexidade | Modelo | Onda | Depende de | Entradas (arquivos e seções) | Saída esperada | Teste que prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Campo `slug` obrigatório em `Product`, preenchido em todos os produtos, com teste de formato e de repetição | feat | média | opus | 1 | nada | `src/data/products.ts` (`Product` e `PRODUCTS`); `docs/adr/0009-migracao-nextjs.md` (D4 e adendo 3, A); os testes que montam um `Product` à mão: `src/data/promo.test.ts`, `src/components/checkoutMessage.test.ts`, `src/components/ProductGrid.test.tsx`, `src/components/ancorasDeTeste.test.tsx`, `src/hooks/itemNavigation.test.ts` | `src/data/products.ts` + os cinco testes + `src/data/slug.test.ts` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 2 | `HojeProvider` e `useHoje()`: a data de hoje lida num ponto só, no navegador, e relida quando a aba volta ao primeiro plano | feat | média | opus | 1 | nada | `src/data/products.ts` (só `todayISO`, sem mudar o arquivo); `src/App.tsx` (o `return` de `App`, com os providers); `src/context/ToastContext.tsx` (como referência de provider); `docs/adr/0009-migracao-nextjs.md` (adendo 3, B) | `src/context/HojeContext.tsx` + `src/App.tsx` + `src/context/HojeContext.test.tsx` + `src/context/HojeContext.ssr.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 3 | Quem mostra preço e quem cobra passam a usar a data de `useHoje()`, e as funções de promoção deixam de ter data padrão | feat | alta | opus | 2 | 1, 2 | `src/context/HojeContext.tsx`; `src/data/products.ts` (`basePrice` até `promoDiscountPct`); `src/hooks/useFilter.ts` (`rank`, `sortProducts`, `filtered`); `src/context/CartContext.tsx` (`addItem`, `addBuque`, `totalPrice`); `src/components/ProductCard.tsx`, `PromoBanner.tsx`, `CartDrawer.tsx`, `ExtrasDialog.tsx`, `Checkout.tsx` e `checkoutMessage.ts` (as chamadas a `activePromo`, `priceFrom`, `basePrice`, `baseImage` e `promoDaysLeft`); `docs/adr/0009-migracao-nextjs.md` (adendo 3, B); `docs/adr/0006-promocoes-por-tempo-limitado.md` | os nove arquivos de `src/` a mudar + os testes que montam esses componentes ou chamam essas funções + `src/context/promocaoNaTela.test.tsx` + `src/context/promocaoNaTela.ssr.test.tsx` | `npx tsc --noEmit`, `npm test -- --watchAll=false` e `npm run build` |
| 4 | Registrar nos docs o que foi feito | docs | baixa | sonnet | 3 | 1, 2, 3 | `docs/seo.md` (Parte 3, Trilha B, linhas B2a e B2b; Parte 5, linha 10a); `docs/entregas/0000-molde.md` (tabela "Áreas sensíveis") | os dois docs | nenhum (docs) |

### Detalhe por item

Vale para todos os itens de código:

- **Não há Testing Library no repo, e esta entrega não instala nada.** HTML do servidor:
  `renderToString` de `react-dom/server`, com `/** @jest-environment node */` no topo e sufixo
  `.ssr.test.tsx`. Comportamento no navegador: `createRoot` de `react-dom/client` e `act` de `react`. Os
  testes da entrega 0001, como `Checkout.test.tsx` e `Checkout.ssr.test.tsx`, são o exemplo, inclusive
  para fixar o relógio.
- Importe `test` e `expect` de `@jest/globals`.
- **Não use `eslint-disable` de `react-hooks/exhaustive-deps`:** a regra não está ligada neste repo e
  o comentário quebra o build. Escreva as dependências verdadeiras.

**Item 1.** `slug: string` logo depois de `name`, com um comentário curto dizendo que vira a URL
`/produto/<slug>` e que não muda depois que essa rota estiver no ar. O valor é **escrito em cada
produto**, nunca calculado em runtime (D4). Regra para preencher: o `name` de hoje em minúsculas, sem
acento, com todo o resto trocado por um hífen só. Exemplos: "Buquê 1 Rosa de Cetim + 7 Ferrero Rocher"
vira `buque-1-rosa-de-cetim-7-ferrero-rocher`; "Buquê Van Gogh - Noite Estrelada" vira
`buque-van-gogh-noite-estrelada`. A regra foi conferida com o catálogo de 2026-12-25 e não gera slug
repetido. O teste prova duas coisas, em `PRODUCTS` inteiro: nenhum slug se repete, e todos casam com
`^[a-z0-9]+(-[a-z0-9]+)*$`. Ele **não** compara slug com nome, porque o nome pode mudar e o slug não.
Nenhuma tela usa o campo nesta entrega.

**Item 2.** `HojeProvider` lê a data com `useSyncExternalStore`:

- `getSnapshot` devolve `todayISO()`; `getServerSnapshot` devolve `null`, que significa "ainda não há
  data";
- `subscribe` escuta `visibilitychange` no `document`, para reler a data quando a aba volta;
- `useHoje()` devolve `string | null` e lança erro fora do provider, como o `useCart`.

O provider entra em `App`, por fora do `CartProvider`. O teste prova: no HTML do servidor a data é
`null`; no navegador ela já está certa **na primeira renderização**, sem passar por `null`; com o
relógio virando o dia, ela só muda depois do `visibilitychange`.

**Item 3.** Em `products.ts`, `activePromo`, `priceFrom`, `basePrice`, `baseImage` e `promoDaysLeft`
recebem `today: string | null` **obrigatório**, sem o padrão `todayISO()`: quem esquecer a data não
compila. Sem data não há promoção. Parâmetro obrigatório não pode vir depois de opcional, então
`variant` passa a ser `ProductVariant | null | undefined`. `todayISO` continua existindo, e só o
`HojeContext` a chama.

- Os componentes, o `useFilter` e o `CartProvider` leem `useHoje()` e passam a data adiante.
  `buildWhatsAppMessage` é função pura: recebe a data como segundo parâmetro, do `Checkout`.
- **Correção junto:** o `AddToCart` de `addItem` e o `ViewContent` do `ExtrasDialog` mandam
  `product.price`, o preço cheio, mesmo com promoção ativa. O ADR-0006, D3, pede o preço promocional no
  `value`. Os dois passam a usar `basePrice` com a data. O `ViewContent` continua saindo uma vez só por
  produto aberto.
- Preço, textos, ordem da grade e formato da mensagem do WhatsApp **não mudam**.

O teste novo usa um produto com promoção de verdade, e o relógio parado no último dia dela. Ele prova:

1. o HTML do servidor traz o preço cheio, a imagem normal e nenhum selo;
2. no navegador, card, faixa, total do carrinho e mensagem do WhatsApp trazem o preço promocional;
3. o relógio passa da meia-noite e o cliente muda a quantidade: card, total e mensagem **continuam
   iguais entre si**, no preço promocional;
4. a aba volta ao primeiro plano: todos passam juntos para o preço cheio.

**Item 4.** Na `seo.md`, B2a e B2b viram ✅, e a linha 10a também, com o link do card da entrega em
"Card". No molde, a área "Preço e promoção" passa a citar também `src/context/HojeContext.tsx`.

### O que olhar na tela (vai para o "Como testar" do PR)

Aparelhos de [`aparelhos-suportados.md`](../aparelhos-suportados.md), no preview da Vercel:

1. **Nada mudou:** a grade tem a mesma ordem e os mesmos preços de hoje. Abrir um produto, adicionar um
   buquê com variante e um chocolate, conferir o total e a mensagem do WhatsApp.
2. **Promoção:** a única cadastrada venceu em 2026-11-30, então não aparece no preview. Para vê-la, no
   computador: rodar `npm start`, mudar a data do sistema para 2026-11-29 e recarregar. O selo, a faixa,
   a primeira posição na grade e o preço promocional aparecem, **sem o preço cheio piscar antes**, e o
   carrinho cobra o mesmo valor. Voltar a data do sistema depois.

## 2. O que fica fora

- **Rota `/produto/<slug>` e os 301:** card #65, na branch `next`.
- **Rota `/diversos` e o mapa de categoria para token:** card #66, na branch `next`.
- **Persistência do carrinho (#48):** falta responder o teto de itens. Também mexe no `CartContext`, e
  por isso não corre ao mesmo tempo que esta entrega.
- **Playwright e os cinco fluxos (#50 e #41):** entrega própria, depois desta.
- **Apagar a promoção vencida de `products.ts`:** ela não aparece mais, e serve para o passo 2 acima.
- **Subir para `production`:** só com pedido explícito.

## 3. Estado

- Todas as ondas fechadas: itens 1, 2, 3 e 4 feitos. Nenhum item aberto.
- Decisões tomadas no caminho: no item 2, o `getSnapshot` devolve uma data guardada, e não
  `todayISO()` a cada chamada. O React chama o `getSnapshot` em todo render, e a data viraria à
  meia-noite sem a aba voltar, o que o próprio plano proíbe.

## 4. Resultado

- **Item 1 (opus):** `slug` obrigatório em `Product`, escrito nos 58 produtos, com teste de formato e de
  repetição.
- **Item 2 (opus):** `HojeProvider` e `useHoje()`. A data é lida uma vez ao montar e relida só quando a
  aba volta ao primeiro plano.
- **Item 3 (opus):** card, faixa, diálogo, carrinho, checkout, mensagem do WhatsApp e ordem da grade usam
  a mesma data. As funções de promoção exigem a data. `AddToCart` e `ViewContent` mandam o preço
  promocional.
- **Item 4 (sonnet):** B2a, B2b e a linha 10a da `seo.md` em ✅; o molde cita o `HojeContext.tsx`.
- **Testes na branch inteira:** `npx tsc --noEmit` sem erros, 18 suítes e 71 testes verdes,
  `npm run build` compilado.
- **Revisor (opus), 1ª rodada:** APROVADO. Uma melhoria corrigida: o resumo da `seo.md` ainda dizia que a
  Trilha B não tinha código. A orquestradora corrigiu outra frase do mesmo doc antes da revisão.
- **Revisor (opus), 2ª rodada, a pedido (2026-12-29):** APROVADO, sem correções. Apontou só a mesma
  decisão pendente abaixo.
- **Falta conferir por uma pessoa:** as telas, no preview da Vercel e com a data do sistema mudada.
- **Decisão pendente (1):** os testes da promoção na tela devem depender de haver uma promoção cadastrada
  no catálogo real? O link do card está no PR.
