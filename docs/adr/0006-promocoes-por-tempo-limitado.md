# ADR-0006 — Promoções por tempo limitado

- **Status:** Aceito — 2026-10-23 · **revisado em 2026-12-25** por [ADR-0009](0009-migracao-nextjs.md)
  (adendo 3, B)
- **Contexto do projeto:** SPA em Create React App (React 18.2, TS 4.9), build **estático**
  na Vercel, **sem backend**. Produtos vivem em
  [`products.ts`](../../src/data/products.ts). Migração para Next.js em andamento
  ([ADR-0009](0009-migracao-nextjs.md)) — nada aqui depende de CRA.

> **Nota de numeração:** o `0006` esteve **reservado** de 2026-07-06 a 2026-11-02 para uma
> decisão de *frete por distância* que vivia só na branch `feat/frete-distancia`, fora da
> `main` — por isso o índice pulava de 0005 para 0007, e por isso o
> [ADR-0008](0008-conversoes-google-ads.md) traz uma nota explicando o salto. Essa decisão
> foi descartada (feature obsoleta antes de ser implementada; branch apagada, commit na tag
> local `arquivo/frete-distancia-obsoleto`) e o número ficou com este ADR. **Referência a
> "ADR-0006" anterior a 2026-10-23 fala de frete, não de promoções** — inclusive o commit
> `docs(frete): troca provedor do ADR-0006 para Google Maps`.

## Contexto

A loja quer baixar o preço de **um** item por um período curto e anunciar isso na vitrine.
O caso disparador é o **Buquê 5 Rosas Nacionais**: R$99,90 → R$89,90 até 31/10/2026.

Promoção é **exceção, não rotina**: a expectativa é um item por vez, raramente, não uma
vitrine inteira em oferta. Isso é um dado de projeto, não um detalhe — é o que justifica a
faixa do topo nomear o produto e o preço em vez de só contar itens, e é o que torna
aceitável um tratamento visual forte no card.

Restrições do código que viram trade-off:

- O preço-base já tem **ponto único de verdade**: `basePrice(product, variant)`
  ([`products.ts`](../../src/data/products.ts)), consumido por carrinho
  ([`CartContext.tsx`](../../src/context/CartContext.tsx)), drawer, checkout, mensagem do
  WhatsApp ([`checkoutMessage.ts`](../../src/components/checkoutMessage.ts)), diálogo de
  extras e pelos dois pixels de conversão (Meta e Google Ads). Se a promoção entrar por
  aí, nenhum desses pontos precisa mudar.
- **Variantes carregam preço absoluto** ([ADR-0005](0005-variantes-de-produto.md)), não
  delta. Não existe forma de "aplicar −10%" sobre uma variante sem inventar semântica nova.
- O build é **estático**: não há "hoje" do servidor para comparar com a data de validade.
- `featured` (selo "Popular") já ocupa o canto superior esquerdo da imagem e já leva o item
  ao topo da ordenação ([`useFilter.ts`](../../src/hooks/useFilter.ts)).

## Decisão

**D1 — Modelo.** `Product` ganha `promo?: ProductPromo`, com **preço absoluto** em centavos
e a data do **último dia válido** em ISO:

```ts
interface ProductPromo {
  price: number;     // 8990 = R$89,90
  expiresAt: string; // "2026-10-31" — inclusive
}
```

`product.price` **continua sendo o preço original**. A vitrine precisa dos dois para mostrar
o riscado, e manter o original no campo canônico evita quebrar silenciosamente a ordenação
e o filtro de faixa de preço.

ISO `YYYY-MM-DD` em vez de `31/10/26`: compara com `<=` em ordem lexicográfica, o que
dispensa parser e fuso horário, e não é ambíguo entre dia/mês.

**D2 — Funções puras, "hoje" como parâmetro.** `activePromo(product, today)`,
`promoDaysLeft(promo, today)` e `promoDiscountPct(product, promo)` recebem a data; o default
`todayISO()` existe só por conveniência nos componentes. Assim os testes fixam a data e não
quebram em 01/11/2026. `promoDaysLeft` **conta o dia de hoje** (1 = último dia, 0 = vencida)
e faz a conta em UTC nas duas pontas, para horário de verão não deslocar um dia.

**D3 — A promoção entra pelo `basePrice`.** `basePrice` passa a devolver
`variant?.price ?? activePromo(product)?.price ?? product.price`. Com isso o preço
promocional é o preço **real** em carrinho, total, checkout, mensagem do WhatsApp e no
`value` das conversões, sem tocar nesses seis arquivos.

**D4 — Promoção + variantes não é suportado.** `activePromo` devolve `null` quando o produto
tem variantes. Preço de variante é absoluto (D1 do ADR-0005) e venceria a promoção, então o
card anunciaria um desconto que o carrinho não aplica. Falhar explícito no domínio é melhor
que divergência de total.

**D5 — O selo de promoção substitui o "Popular".** Os dois não coexistem: empilhariam no
mesmo canto, e um item em promoção é naturalmente o item popular do momento. O selo mostra o
desconto (`−10%`), e a promoção entra na ordenação **acima** de `featured`.

**D6 — Duas cores, duas informações.** Vermelho (`--promo`) para desconto, âmbar
(`--urgent`) para prazo. São perguntas diferentes ("é barato" vs. "é agora"); com uma cor só,
a contagem de dias vira ruído e não é lida.

**D7 — O preço antigo mora FORA do footer do card.** O footer tem `min-height` fixa e abriga
só o preço efetivo e o botão. O preço riscado e a contagem ficam numa linha acima. Razão: o
footer precisa ter a **mesma altura** com e sem promoção, senão o botão "Adicionar" sai da
linha dos cards vizinhos na grade do desktop.

**D8 — A faixa do topo não é clicável.** Filtrar só promoções exigiria um parâmetro novo na
URL e mexeria no contrato de escritor único do [ADR-0001](0001-filtros-na-url.md). Com
promoção sendo exceção e o item já aparecendo no topo da ordenação (D5), o filtro não se
paga. A faixa lê o **catálogo inteiro**, não a lista filtrada, para não desaparecer quando o
filtro ativo esconde o item em promoção.

## Consequências

- Mudar uma promoção é editar duas linhas em `products.ts`; nenhum componente muda.
- A promoção **expira sozinha**: vencida, `activePromo` devolve `null`, o card volta ao preço
  cheio, o selo e a faixa desaparecem e a ordenação volta ao normal. Não é preciso deploy
  para encerrar — mas é preciso um deploy para **limpar** o campo morto.
- **O relógio é o do visitante.** Build estático não tem hora de servidor. Data errada no
  dispositivo → preço errado para aquele cliente. Aceito: a alternativa (buscar a hora de um
  endpoint no load) adiciona latência e um ponto de falha na vitrine toda, por R$10 de
  diferença. Se promoções virarem rotina ou os valores crescerem, revisar.
- `price-asc`/`price-desc` e o filtro de faixa passam a usar o preço **efetivo**, que é o
  anunciado no card. Um item promocional pode mudar de faixa de preço durante a promoção.
- Promoção com variantes fica pendente de decisão (D4). Se for preciso, o caminho é promoção
  **por variante**, não por produto.

## Adendo — 2026-11-02: imagem própria da promoção

A primeira campanha (Buquê 5 Rosas Nacionais, 23–31/10) usou uma imagem de divulgação com
selo de desconto. Ao vencer, a promoção se desligou sozinha como previsto, **mas a imagem
não** — ela morava em `product.image` e precisou de edição manual (troca do arquivo e da
referência) depois do fim. Dado morto que exige intervenção humana é exatamente o que D1
tentou evitar no preço.

**D9 — `ProductPromo` ganha `image?`.** A imagem da campanha vive dentro de `promo`, então
expira com ela. `product.image` volta a valer sozinho, sem deploy de limpeza.

**D10 — `baseImage(product, variant, today)` é o ponto único de verdade da imagem**, espelhando
o `basePrice` de D3. Precedência **variante > promoção > produto**, a mesma do preço. Usar
`product.image` direto volta a ser erro: a imagem da campanha apareceria no card e não no
diálogo, ou sobreviveria ao fim da promoção em um dos dois. Os três consumidores
(`ProductCard`, `CartDrawer`, `ExtrasDialog`) passam por ele.

Consequência aceita: um item no carrinho desde antes do vencimento tem a miniatura trocada
quando a promoção cai, porque `baseImage` recalcula no render. É o mesmo comportamento do
preço (D3) — e o preço é o que importa estar coerente com o que o cliente vai pagar.

`promo.image` não cobre `video`: nenhuma campanha pediu vídeo próprio ainda, e um segundo
campo opcional sem caso de uso é especulação.

## Adendo — 2026-12-25: "hoje" sob HTML estático do Next

Ajusta o **D2** e o **D3**. O [ADR-0009](0009-migracao-nextjs.md), adendo 3, B, decide que o HTML
gerado na build leva o preço cheio e que "hoje" vem de **uma leitura só**, no navegador, repassada a
quem mostra e a quem cobra. Os componentes deixam de usar o valor padrão `todayISO()` do parâmetro
`today`: na build, ele devolveria a data do deploy; em leituras separadas, vitrine e total poderiam
discordar na virada do dia. Por isso quem chama `basePrice` e `baseImage` passa a informar a data, o
que o D3 dispensava. O relógio segue sendo o do visitante, como nas Consequências acima.
