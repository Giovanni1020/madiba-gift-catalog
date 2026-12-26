# Entrega 0001: correções na base CRA antes da migração

É o **item 8** da ordem consolidada da [`seo.md`](../seo.md), Parte 5: os achados F1 a F6, F9 e F10 de
[`achados-pre-migracao.md`](../achados-pre-migracao.md). Tudo que toca `src/` entra antes do scaffold
da v1.2 (decisão 9 dos achados): escrito agora, o lift-and-shift carrega de graça.

```yaml
entrega: 0001
titulo: Correções na base CRA antes da migração (F1 a F6, F9 e F10)
data: 2026-12-25
branch: fix/correcoes-base-cra
base: main
card: "https://trello.com/c/eR4pp8pg" # item 8 da seo.md, Parte 5; achados com card próprio: #71, #72, #73, #74 e #75
paralelo: 5
revisao: opus
portao: merge
```

## 1. Itens

| # | Item | Tipo | Complexidade | Modelo | Onda | Depende de | Entradas (arquivos e seções) | Saída esperada | Teste que prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Carrinho fechado some do leitor de tela e do `Tab`, sem mudar a animação (F1, #71) | fix | média | sonnet | 1 | nada | `src/components/CartDrawer.tsx` (o `<aside>`); `src/components/CartDrawer.css` (`.cart-drawer` e `.cart-drawer--open`); `docs/achados-pre-migracao.md` § F1 | os dois arquivos + `src/components/CartDrawer.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 2 | Checkout: datas mínima e máxima calculadas depois da montagem (F10) e `noopener` ao abrir o WhatsApp (F5, #75) | fix | média | opus | 1 | nada | `src/components/Checkout.tsx` (`isoLocalDate`, `minData`/`maxData`, `handleSubmit`, os dois `<input type="date">`); `docs/achados-pre-migracao.md` § F5 e § F10 | `src/components/Checkout.tsx` + `src/components/Checkout.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 3 | Consentimento lido do `localStorage` depois da montagem, com o banner só quando a leitura já aconteceu (F9) | fix | média | opus | 1 | nada | `src/hooks/useConsent.ts` (inteiro, 36 linhas); `src/components/ConsentBanner.tsx` (inteiro, 53 linhas); `docs/achados-pre-migracao.md` § F9 | os dois arquivos + `src/components/ConsentBanner.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 4 | Âncoras de teste: `data-testid="product-card"` no card (F3, #73) e `data-testid="filtro-contagem"` na contagem (F6, #72) | chore | baixa | sonnet | 1 | nada | `src/components/ProductCard.tsx` (o `<article>`); `src/components/FilterBar.tsx` (`filterbar__count`) | os dois arquivos + `src/components/ancorasDeTeste.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 5 | Remover o filtro de preço de ponta a ponta e reescrever o estado vazio da grade, com botão que limpa os filtros (F2 + F4, #74) | chore | alta | opus | 2 | 4 | `src/hooks/filterParams.ts`; `src/hooks/useFilter.ts`; `src/hooks/filterParams.test.ts`; `src/components/FilterBar.tsx` (props e bloco comentado); `src/App.tsx` (`<FilterBar>` e `<ProductGrid>`); `src/components/ProductGrid.tsx` (estado vazio); `src/components/ProductGrid.css` (`.grid__empty`) | os sete arquivos + `src/components/ProductGrid.test.tsx` + `src/hooks/useFilter.test.tsx` | `npx tsc --noEmit`, `npm test -- --watchAll=false` e `npm run build` |
| 6 | Registrar nos docs o que mudou: adendo no ADR-0001, estado dos achados e da ordem de execução | docs | baixa | sonnet | 3 | 1, 2, 3, 4, 5 | `docs/adr/0001-filtros-na-url.md` (cabeçalho e fim); `docs/adr/0000-template.md` (comentário "Como mudar um ADR"); `docs/achados-pre-migracao.md` (§ Índice, § F1 a § F10 e a decisão 10); `docs/seo.md` (Parte 5, linha 8 da tabela); `docs/branches-e-deploy.md` (§ Regras, "achados F1–F8") | os quatro docs | nenhum (docs) |

### Detalhe por item

Vale para todos os itens de código:

- **Não há Testing Library no repo, e esta entrega não instala nada.** Dá para testar com o que já
  existe. HTML do servidor: `renderToString` de `react-dom/server`, com
  `/** @jest-environment node */` no topo do arquivo. Comportamento no navegador: `createRoot` de
  `react-dom/client` e `act` de `react`, no ambiente jsdom padrão. As duas formas não
  cabem no mesmo arquivo: se o item precisar das duas, crie um segundo arquivo com o sufixo
  `.ssr.test.tsx`.
- Importe `test` e `expect` de `@jest/globals`, como nos testes que já existem.
- **Não use `eslint-disable` de `react-hooks/exhaustive-deps`:** a regra não está ligada neste repo e
  o comentário quebra o build.

**Item 1.** `aria-hidden={!isOpen}` no `<aside>`. No CSS, fechado leva `visibility: hidden` com atraso
de 0.3s, igual à duração do `transform`, e aberto leva `visibility: visible` sem atraso: assim a gaveta
continua visível enquanto desliza para fora. Não usar `inert`: o React 18 não o repassa. O teste prova
que o `<aside>` fechado sai com `aria-hidden="true"` e que, depois de `openCart()`, ele não sai mais.

**Item 2.** `minData` e `maxData` começam em `""` e são preenchidas em um `useEffect` de montagem; com
o valor vazio, o atributo não vai para o HTML (`min={minData || undefined}`). As mensagens de
`onInvalid` continuam usando as mesmas variáveis. Em `handleSubmit`,
`window.open(url, "_blank", "noopener")`. O teste prova três coisas: o HTML do servidor não tem `min`
nem `max` com data; depois da montagem, o `min` é a data local de hoje e o `max` é a de 30 dias à
frente; e o envio chama `window.open` com `"noopener"`. `Checkout` recebe `form` por prop, então o
teste pode passar um formulário falso já válido, sem telefone nem nome de pessoa real.

**Item 3.** O hook precisa distinguir **"ainda não li"** de **"leu, e a pessoa não decidiu"**: hoje os
dois são `null`, e trocar só o valor inicial faria o banner piscar para quem já escolheu. Enquanto não
leu, o banner não renderiza **e nenhuma tag carrega**. Continua valendo o que o hook já garante: sem
`localStorage`, a escolha vale para a sessão. O teste prova: HTML do servidor vazio; indeciso vê o
banner; `granted` gravado não vê o banner e as tags são chamadas; `denied` gravado não vê o banner e
**nenhum script** é inserido no `document`. Use IDs falsos em `process.env` dentro do teste, nunca os
do `.env.local`.

**Item 4.** Só os dois atributos e o teste. **Não** mexer no `aria-label` do card: corrigir o texto é
decisão de UX à parte.

**Item 5.** Sai a cadeia inteira: o `<select>` comentado, `PriceRange`, `PRICE_TO_URL`, `URL_TO_PRICE`,
`matchesPrice`, `setPriceRange`, o campo `priceRange` de `Filters` e as props em `App.tsx` e
`FilterBar.tsx`. `priceFrom` **fica**: a ordenação usa. `?preco=alto` passa a ser parâmetro
desconhecido, e a auto-limpeza do ADR-0001 o apaga da URL; troque os casos de preço de
`filterParams.test.ts` por um caso que prove isso, sem perder a cobertura de categoria inválida.
Estado vazio:

- título: "Nenhum presente encontrado para esses filtros." (como hoje);
- dica: "Tente outra busca ou mude a categoria.";
- botão: "Ver todos os presentes", que chama um `clearFilters` novo do `useFilter`. Ele volta para
  `DEFAULT_FILTERS` (busca, categoria e ordenação) e não mexe no produto aberto (`openItemId`).

O botão tem pelo menos 44 px de altura, usa as cores que o site já tem e não estoura a tela em 360 px.

_Acréscimo, com o PR já aberto (decisão respondida em 2026-12-25,
[card](https://trello.com/c/4y5Dxudi)):_ os textos do estado vazio escurecem, para dar para ler sobre o
fundo creme. Título em `#555` e dica em `#666`, cinzas que o site já usa, os dois acima de 4,5:1.

**Item 6.**

- **ADR-0001:** o texto original fica como está. Entra no fim
  `## Adendo — 2026-12-25: filtro de preço removido`, dizendo que `?preco=` deixou de existir porque o
  `<select>` estava comentado e nenhum cliente produzia essa URL; que link antigo com `?preco=` abre o
  catálogo sem esse filtro; e que isso vale também onde o ADR-0009 cita `?preco=`. A query viva passa a
  ser `categoria`, `ordem`, `q` e `item`.
- **Achados:** no Índice, a coluna Card passa a apontar #71 (F1), #74 (F2 e F4), #73 (F3), #75 (F5) e
  #72 (F6), e F1 a F6, F9 e F10 ganham "resolvido na entrega 0001". Cada uma dessas seções recebe uma
  linha com o mesmo aviso; o relato do achado fica. F7 e F8 não mudam. Na decisão 10, "F1–F8" vira
  "F1–F10".
- **`seo.md`, Parte 5, linha 8:** Card vira "#71 a #75" e o Estado vira ✅, com a ressalva de que o
  #48 continua aberto.
- **`branches-e-deploy.md`:** "F1–F8" vira "F1–F10".

### O que olhar na tela (vai para o "Como testar" do PR)

Aparelhos de [`aparelhos-suportados.md`](../aparelhos-suportados.md), no preview da Vercel:

1. **Carrinho:** abrir e fechar pelo X, por fora e pelo "voltar" do celular. A animação é a mesma de
   hoje. No computador, com o carrinho fechado, apertar `Tab` até o fim da página: o foco nunca some.
2. **Checkout:** no campo de data, só dá para escolher de hoje a 30 dias. "Enviar pelo WhatsApp" abre
   a conversa, no iPhone, no Android e dentro do navegador do Instagram.
3. **Banner de cookies:** em aba anônima ele aparece; depois de recusar e recarregar, não aparece nem
   pisca. O preview precisa ter ao menos um ID de anúncio configurado para o banner existir.
4. **Busca sem resultado** (digitar "zzz"): texto novo e botão que traz o catálogo de volta, sem
   estourar a tela em 360 px.

## 2. O que fica fora

- **Persistência do carrinho (#48):** o card ainda tem um ponto a confirmar sobre o teto de itens.
- **F8 (travas dos E2E) e o Playwright (#50 e #41):** entrega própria, depois desta. Os testes
  dependem das âncoras do item 4 e do carrinho do item 1.
- **F7:** sem ação agora, por decisão do ADR-0009, D6.
- **`window.location` no initializer do `useFilter`:** é o card #64, na branch `next`. Aqui o item 5
  só tira o preço.
- **Relógio da promoção no HTML estático, rota da categoria "Diversos" e campo `slug`:** decididos
  em 2026-12-25, no adendo 3 do ADR-0009, que sobe em PR próprio. O relógio e o `slug` viram itens
  de uma entrega seguinte, ainda na `main`; a rota fica para a branch `next`.
- **`aria-live` na contagem, texto do `aria-label` do card e devolver o foco ao fechar o carrinho:**
  melhorias de acessibilidade, não pré-requisito da migração.
- **Subir para `production`:** só com pedido explícito, e depois do baseline (#56), que mede o site
  que está no ar hoje.

## 3. Estado

_A orquestradora reescreve ao fechar cada onda. É o que permite retomar se a sessão cair._

- Ondas 1, 2 e 3 fechadas. Itens fechados: 1 a 6, todos juntados sem conflito. Itens abertos: nenhum.
- Decisões tomadas no caminho: o item 5 também mexeu em `src/components/ancorasDeTeste.test.tsx`, que
  nasceu no item 4 e passava as props de preço ao `FilterBar`. Os itens 2 e 3 ganharam um segundo
  arquivo de teste (`.ssr.test.tsx`), como o plano previa.

## 4. Resultado

Na branch inteira: `npx tsc --noEmit` limpo, 54 testes verdes (eram 33) e `npm run build` compilando.
Nada foi conferido em navegador: isso é o "Como testar" do PR.

- **Item 1** (sonnet): `aria-hidden` no `<aside>` e `visibility` com atraso de 0.3s ao fechar. O teste
  cobre o `aria-hidden`; a saída do `Tab` vem do CSS e só se prova na tela.
- **Item 2** (opus): `min` e `max` calculados depois da montagem e `noopener` no WhatsApp. Testes com
  relógio fixo, HTML do servidor e envio.
- **Item 3** (opus): o hook começa em `"unread"` e lê o `localStorage` depois da montagem; nesse estado
  não há banner nem tag. Testes de indeciso, aceito, recusado e sem `localStorage`.
- **Item 4** (sonnet): `product-card` e `filtro-contagem`, com teste.
- **Item 5** (opus): filtro de preço removido inteiro, `?preco=` some da URL, e a grade vazia ganhou o
  botão "Ver todos os presentes" (`clearFilters`). Testes do hook, da grade e da URL.
- **Item 6** (sonnet): adendo no ADR-0001 e estado atualizado nos achados, na `seo.md` e em
  `branches-e-deploy.md`.

**Revisor (Opus), 1ª rodada, automática: APROVADO.** Uma melhoria, já corrigida: a `seo.md` ainda
citava `?preco=` e `?busca=` (o certo é `?q=`) e tratava F9 e F10 como armadilhas abertas.

**Revisor (Opus), 2ª rodada, a pedido: APROVADO**, sem nada a corrigir e com uma decisão nova.

**Decisão respondida:** os textos da busca sem resultado escureceram (acréscimo do item 5).

**Decisões pendentes**, cada uma com card próprio, linkado no PR:

- Escurecer um pouco o rosa dos botões com texto branco, no site todo?
- Depois de "Ver todos os presentes", o foco do teclado deve ir para a contagem de itens?
