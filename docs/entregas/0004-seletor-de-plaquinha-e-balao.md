# Entrega 0004: escolher plaquinha e balão numa grade com foto

No modal de adicionais, plaquinha e balão são hoje um carrossel com um `<select>` embaixo. O cliente
passa imagem por imagem, e na plaquinha a lista ainda muda conforme a foto que está na tela. Esta entrega
troca os dois por um botão com miniatura, que abre uma grade com foto, nome e busca. O modelo é o seletor
de item do gerenciador de pedidos (`app/pedidos/novo/seletor-de-item.tsx`); o que importa dele está
descrito aqui, porque o worker não enxerga aquele repositório.

**Ordem:** roda **antes** da 0003 (carrinho e testes de ponta a ponta). As duas mexem no `ExtrasDialog`, e
assim os testes de ponta a ponta já nascem em cima da tela nova.

```yaml
entrega: 0004
titulo: Escolher plaquinha e balão numa grade com foto e busca
data: 2026-12-29
branch: feat/seletor-de-plaquinha-e-balao
base: main
card: "https://trello.com/c/OGmcX1MJ"   # pedido do Giovanni em 2026-12-29, o carrossel com select é ruim de usar
paralelo: 5
revisao: opus
portao: merge
```

## 1. Itens

| # | Item | Tipo | Complexidade | Modelo | Onda | Depende de | Entradas (arquivos e seções) | Saída esperada | Teste que prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Uma foto por modelo: as plaquinhas viram JPEG recortado, e nasce a lista única de plaquinhas e balões, com a função de busca | feat | média | opus | 1 | nada | `public/images/plaquinha-*.png`; `src/data/products.ts` (de `BALAO_OPTIONS` até `BuqueExtras`); `src/components/ExtrasDialog.tsx` (`PLAQUINHA_IMAGES`, `BALAO_IMAGES` e `BALAO_DISPLAY_OPTIONS`) | 17 `public/images/plaquinha-*.jpeg` no lugar dos 18 PNG + `src/data/adicionais.ts` + `src/data/adicionais.test.ts` + `src/data/products.ts` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 2 | O popup: grade com foto e nome, "sem plaquinha" na primeira ficha, busca e item escolhido destacado | feat | média | sonnet | 2 | 1 | `src/data/adicionais.ts`; `src/components/ImageLightbox.tsx` (como referência de overlay); `src/components/ExtrasDialog.css` (`.bed__cartao-opt--active`, `.bed__close`); `src/App.css` (variáveis de cor); `docs/aparelhos-suportados.md` | `src/components/SeletorDeAdicional.tsx` + `.css` + `.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 3 | O botão "Adicionar plaquinha" / "Adicionar balão", com a miniatura à direita e outra cor quando há escolha | feat | baixa | sonnet | 2 | 1 | `src/data/adicionais.ts`; `src/components/ExtrasDialog.css` (`.bed__cartao-opt` e `--active`); `src/App.css` (variáveis de cor); `docs/aparelhos-suportados.md` | `src/components/BotaoDeAdicional.tsx` + `.css` + `.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 4 | O modal de adicionais usa o botão e o popup; carrossel e selects saem; o "voltar" do celular fecha só o popup | feat | alta | opus | 3 | 2, 3 | `src/components/ExtrasDialog.tsx`; `src/components/ExtrasDialog.css` (`.plaq-carousel*`, `.bed__select*`, `.bed__clear-btn`); `src/components/ExtrasDialog.test.tsx`; `src/components/SeletorDeAdicional.tsx`; `src/components/BotaoDeAdicional.tsx`; `src/data/adicionais.ts`; `src/data/products.ts` (`PLAQUINHA_OPTIONS_BY_GROUP`); `src/App.tsx` (`onPop` e o efeito de `mountItemRef`); `src/overlayHistory.ts`; `docs/adr/0009-migracao-nextjs.md` (D6) | `src/components/ExtrasDialog.tsx` + `.css` + `.test.tsx` + `src/data/products.ts` | `npx tsc --noEmit`, `npm test -- --watchAll=false` e `npm run build` |
| 5 | Registrar nos docs a segunda camada que responde ao "voltar" | docs | baixa | sonnet | 4 | 4 | `docs/adr/0009-migracao-nextjs.md` (D6, D7 e o formato do Adendo 3); `docs/escopo-v1.2.md` (critérios de aceite: "Zoom no diálogo" e "Nenhum `history.pushState`"); `docs/adr/0004-navegacao-entre-itens-no-dialogo.md` (D3) | os três docs | nenhum (docs) |

### Detalhe por item

Vale para os itens de código:

- Não há Testing Library, e esta entrega não instala nada. Navegador: `createRoot` de `react-dom/client`
  e `act` de `react`; `test` e `expect` de `@jest/globals`. `ExtrasDialog.test.tsx` é o exemplo.
- **Não use `eslint-disable` de `react-hooks/exhaustive-deps`:** a regra não está ligada e o comentário
  quebra o build.
- O jsdom deste repo (16.7) conhece `<dialog>`, mas **não** `showModal()`, `close()` nem `matchMedia`.

**Item 1.**

*Fotos.* As 18 plaquinhas são PNG de cerca de 322 × 322, e 9 delas têm uma faixa branca de até 8 px num
dos lados. Recorte o retângulo **x 8, y 5, 312 × 312** e grave em JPEG, qualidade 88. Dá para fazer com
`System.Drawing` no PowerShell, sem instalar nada. Conferido em 2026-12-29: o recorte tira a faixa das 18
sem cortar letra, e o conjunto cai de 1.115 KB para cerca de 360 KB. Três arquivos não seguem o nome do
PNG:

| PNG de hoje | JPEG | Por quê |
|---|---|---|
| `plaquinha-feliz-mae.png` | `plaquinha-te-amo-mae.jpeg` | a peça diz "Te ❤ Mãe", que no site já se chama "Te Amo Mãe" |
| `plaquinha-te-amo-2.png` | `plaquinha-te-amo-coracao.jpeg` | é o modelo dentro do coração grande |
| `plaquinha-sucesso-2.png` | nenhum | é a mesma peça de `plaquinha-sucesso.png` em outro ângulo |

*Lista.* `src/data/adicionais.ts`, sem React:

- `Adicional<T>` com `nome`, `imagem` e `inteira?` (arte recortada em fundo branco, que aparece inteira em
  vez de preencher o quadro);
- `PLAQUINHAS`, 22 modelos, nesta ordem. Ilustradas, com `inteira`, nos `tag-*.jpeg` de hoje: Bailarina
  Loira, Bailarina Morena, Formatura Loira, Formatura Morena, Formatura ABC. Depois: Te Amo, Te Amo
  (Coração), Amor, Com Amor, Com Carinho, Você é Especial, Gratidão, Parabéns, Parabéns pelo seu Dia,
  Parabéns pela Formatura, Sucesso, Te Amo Mãe, Mãe Te Amo, Mãe Você é Especial, Vó te Amo, Quer Namorar
  Comigo?, Quer Casar Comigo?;
- `BALOES`, os 4 com foto: Te Amo, Com Carinho, Parabéns (Rosa), Parabéns (Verm.);
- `PLAQUINHA_EXEMPLO` (Formatura Morena) e `BALAO_EXEMPLO` (Com Carinho), as miniaturas de quem ainda não
  escolheu;
- `PlaquinhaOption` e `BalaoOption` saem das listas. Modelo novo passa a ser uma linha só;
- `buscarAdicionais(termo, itens)`: sem acento, sem diferença de maiúscula, e **todas** as palavras em
  qualquer ordem. "mae especial" acha "Mãe Você é Especial". Termo vazio devolve tudo.

Os nomes vão para o carrinho e para a mensagem do WhatsApp. Fora "Te Amo (Coração)", **nenhum muda**.

*`products.ts`.* Saem `BALAO_OPTIONS`, `PLAQUINHA_OPTIONS` e os dois tipos, que passam a vir de
`adicionais.ts`. Para o `ExtrasDialog` continuar compilando até o item 4, `products.ts` reexporta os tipos
e mantém `PLAQUINHA_OPTIONS_BY_GROUP`. Preço não muda.

*Testes:* nenhum nome repetido em cada lista; toda imagem da lista existe em `public/`; todo
`plaquinha-*` de `public/images` está na lista; a busca.

**Item 2.** Propriedades: `titulo`, `textoSemEscolha`, `itens`, `escolhido`, `comBusca`,
`onEscolher(nome | null)` e `onFechar()`. Não conhece carrinho, preço nem histórico.

- **`<dialog>` nativo com `showModal()`**, como no gerenciador: foco preso dentro, Esc e fundo inerte sem
  código próprio. O componente **só é montado quando o popup abre**, e chama `showModal()` ao montar. É
  isso que segura as imagens: antes de abrir, nenhum `<img>` da grade existe. Dentro da grade, cada foto
  leva `loading="lazy"`, `decoding="async"`, `width` e `height`, e só baixa ao chegar perto da tela.
- **Um caminho só para fechar.** X, clique fora, Esc e escolher um item chamam `dialog.close()`, e
  `onFechar` sai **uma vez**, do evento `close`. No Chrome do Android, o "voltar" também chega por aí.
- **Armadilhas:** em desenvolvimento o `StrictMode` monta duas vezes: só chame `showModal()` se o diálogo
  não estiver aberto, e não chame `close()` na limpeza do efeito, que fecharia o popup ao abrir. Sem
  `showModal`/`close` (jsdom, iOS anterior a 15.4), use o atributo `open` e chame `onFechar` direto.
  `display: flex` só em `dialog[open]`; sem isso, o diálogo fechado aparece na página.
- **Primeira ficha: `textoSemEscolha`** ("Sem plaquinha"), com um "✕" no lugar da foto e visual neutro.
  Chama `onEscolher(null)`. Fica em primeiro **mesmo com busca digitada** e nunca recebe a cor de
  escolhido.
- **Ficha escolhida:** borda `--brand-pink`, fundo `#fdeef3`, um "✓" e `aria-current="true"`.
- **Busca** só com `comBusca`. O campo tem rótulo e fonte de 16 px, porque abaixo disso o iPhone dá zoom
  sozinho. Recebe o foco ao abrir **só com mouse** (`pointer: fine`): no celular o teclado cobriria a
  grade. Sem resultado: "Nenhum modelo com esse nome."
- **Tamanho** _(ajustado na revisão do PR, Giovanni, 2026-12-29: era tela cheia no celular)_**:** cartão com a
  mesma margem de 16 px, canto e sombra do modal do produto (`.bed`), e de até 44rem × 85dvh a partir de
  640 px. Três colunas no celular; acima, quantas couberem. Só a grade rola: título e busca ficam fixos.
  Foto quadrada; nome em até duas linhas, com o espaço das duas reservado. Sem busca (balão), o cartão acompanha
  o conteúdo, com a mesma altura como máximo _(pedido do Giovanni em 2026-12-29, a confirmar no preview)_.
- **Banner de cookies** _(decidido na revisão do PR, Giovanni, 2026-12-29)_**:** o popup pode cobri-lo enquanto
  estiver aberto. O comentário do `ConsentBanner.css` cita essa exceção.
- Todo botão é `type="button"`.

*Testes:* a primeira ficha é a de tirar, inclusive buscando; "mae" filtra; tocar chama `onEscolher` com o
nome e `onFechar` uma vez; a escolhida tem `aria-current`; sem `comBusca` não há campo.

**Item 3.** Propriedades: `rotulo` ("plaquinha" ou "balão"), `escolhido` (`Adicional | null`), `exemplo`,
`total` e `onAbrir`. É **um botão só**: texto à esquerda, miniatura de 72 × 72 à direita, com `lazy`.

| | Sem escolha | Com escolha |
|---|---|---|
| Texto | "Adicionar plaquinha" e, menor, "Ver os 22 modelos" | "✓ Te Amo" e, menor, "Trocar ou tirar" |
| Miniatura | a do `exemplo` | a do item escolhido |
| Cor | borda e fundo neutros | borda `--brand-pink`, fundo `#fdeef3`, texto `--brand-pink-darker` |

A cor nunca é o único sinal: o texto muda junto. O nome acessível diz o que é e o que faz ("Plaquinha: Te
Amo. Trocar ou tirar"), e a miniatura leva `alt=""`. `inteira` usa `object-fit: contain` em fundo branco;
o resto, `cover`, e nos balões `object-position: center 30%`, porque o balão fica na metade de cima da
foto. Nome comprido não estoura em 360 px. O botão aceita `ref`, para o foco poder voltar a ele.

**Item 4.**

- **As regras de escolha não mudam:** `handlePlaquinha` e a troca do balão continuam iguais, com a tag
  personalizada saindo (e o aviso) quando entra uma plaquinha, e com balão **ou** plaquinha nas cestas.
  Quando uma regra tira a plaquinha ou o balão, o botão volta ao exemplo sozinho.
- **Sai:** `ImageCarousel`, `PLAQUINHA_IMAGES`, `BALAO_IMAGES`, `BALAO_DISPLAY_OPTIONS`, as páginas dos
  carrosséis, `handlePlaquinhaPage`, os dois `<select>`, os "✕" ao lado deles, o CSS que ficar sem uso, e,
  em `products.ts`, `PLAQUINHA_OPTIONS_BY_GROUP` e a reexportação dos tipos.
- **Uma camada só.** Zoom e popup nunca abrem juntos. Troque o estado `zoom` por um estado `camada`
  (zoom, plaquinha, balão ou nada), com um abrir e um fechar, para existir **um único** `pushState` no
  arquivo. Ele preserva o que já está no estado, `{ ...window.history.state, camada: true }`, como o
  ADR-0009 (D6) exige.
- **Fechar:** zere o estado primeiro e só depois desfaça a entrada do histórico, se ela for de camada. No
  iPhone o "voltar" chega pelo `popstate`, que só zera o estado. Nos dois casos o modal do produto
  continua aberto e o foco volta ao botão que abriu.
- **Teclado:** com qualquer camada aberta, Esc não fecha o modal do produto e ←/→ não trocam de produto.
- **Recarregar com uma camada aberta:** a entrada fica no histórico, e o primeiro toque no X do produto
  não faz nada. Já acontece hoje com o zoom. Ao montar, se o estado do histórico for de camada, volte uma
  entrada, **uma vez só**, mesmo com o `StrictMode`.
- O popup é renderizado ao lado do `ImageLightbox`, fora do `.bed`, para o toque nele não virar gesto de
  arrastar a mídia. Busca só na plaquinha: 4 balões cabem na tela.

*Testes:* os três de hoje, reescritos para o botão e o popup, sem perder nenhuma regra; antes de abrir,
nenhuma imagem de plaquinha além do exemplo está na página; escolher troca a miniatura, e "Sem plaquinha"
devolve o exemplo e tira o valor do total; Esc e `popstate` com o popup aberto não chamam `onDismiss`.

**Item 5.** O escopo da v1.2 só permite `pushState` manual no lightbox. O popup precisa da mesma exceção:
o "voltar" do celular tem de fechar só ele.

- **ADR-0009, "Adendo 4 — 2026-12-29":** ajusta a **D6** (são duas as camadas que continuam client, o zoom
  e o seletor de plaquinha e balão, com o mesmo `pushState` e a mesma regra de preservar o estado) e a
  **D7** (os carrosséis não existem mais; `next/image` vai na grade e nas miniaturas). O texto antigo
  fica.
- **`escopo-v1.2.md`:** o critério do zoom passa a valer também para o seletor, e o do `pushState` passa a
  dizer "exceto a camada do diálogo de produto: zoom e seletor".
- **ADR-0004, adendo curto na D3:** os `<select>` saíram; a trava de ←/→ continua valendo para campo de
  texto e passa a valer com o popup aberto.

### O que olhar na tela (vai para o "Como testar" do PR)

Aparelhos de [`aparelhos-suportados.md`](../aparelhos-suportados.md), no preview da Vercel, começando por
360 × 800:

1. **Fluxo:** abrir um buquê, tocar em "Adicionar plaquinha", buscar "mae", escolher. O botão muda de cor,
   mostra a foto e o nome, e o total sobe. Abrir de novo e tocar em "Sem plaquinha": volta tudo ao início.
   Repetir com o balão.
2. **O exemplo não engana:** sem escolha, dá para perceber que a miniatura é só um exemplo?
3. **"Voltar" do celular**, no iPhone **e** no Chrome do Android: com o popup aberto, fecha só o popup; de
   novo, fecha o produto. Conferir também o zoom da foto do produto, que passou a usar o mesmo código.
4. **Imagens:** na aba Network, filtrando por `plaquinha-`, nada baixa ao abrir o site nem ao abrir o
   produto. Só ao abrir o popup, e aos poucos conforme a grade rola.
5. **Cesta com "balão ou plaquinha":** escolher um devolve o outro ao exemplo.
6. **WhatsApp:** pedido com "Te Amo (Coração)" chega com esse nome.

## 2. O que fica fora

- **Baixar as fotos em segundo plano, depois do resto do site:** abriria a grade já pronta, mas gastaria
  cerca de 700 KB do plano de dados de todo visitante, inclusive de quem nunca abre o popup. Se a grade
  parecer lenta no preview, vira decisão.
- **Ampliar a foto da plaquinha e do balão:** o carrossel abria o zoom ao tocar. Na grade, tocar escolhe,
  e as fotos das plaquinhas têm 312 px, sem detalhe a mais para mostrar.
- **Reduzir as fotos dos balões e das ilustradas**, que são bem maiores que a grade: o `next/image`
  (ADR-0009, D7) resolve na migração.
- **Tag personalizada, cartão, polaroides e chocolates:** continuam como estão.
- **Balões sem foto** ("Com Carinho (rosa)" e "Te Amo Mãe"): já não apareciam no site. Saem do código e
  voltam com uma linha quando houver foto.
- **Subir para `production`:** só com pedido explícito.

## 3. Estado

_A orquestradora reescreve ao fechar cada onda. É o que permite retomar se a sessão cair._

- **Preparação: feita em 2026-12-29.** As 18 fotos novas entraram na `main` pelo
  [PR 140](https://github.com/Giovanni1020/madiba-gift-catalog/pull/140), que também removeu
  `plaquinhas1.jpg`, `plaquinhas2.jpg` e `plaquinhas3.jpg`. Até o merge desta entrega, três telas do
  carrossel antigo ficam sem imagem na `main`: **não promover a `main` para `production` antes disso.**
- Ondas: as 4 fechadas, com os 5 itens. Revisão final feita (2 rodadas) e corrigida.
  Itens abertos: nenhum.
- Decisões no caminho: a busca aceita pedaço de palavra, para a grade filtrar enquanto se digita ("amor" também traz
  "Quer Namorar Comigo?"); os popups se chamam "Plaquinha" e "Balão".
- Decisões tomadas antes de começar (Giovanni, 2026-12-29): "Sucesso" é uma peça só; o "Te Amo" emoldurado
  se chama "Te Amo (Coração)"; esta entrega roda antes da 0003.

## 4. Resultado

- **Item 1** (Opus): 17 plaquinhas em JPEG de 312 × 312 no lugar dos 18 PNG, de 1.115 KB para 345 KB, e a lista única
  em `src/data/adicionais.ts`, com a busca. Nenhum nome mudou; "Te Amo (Coração)" é novo.
- **Item 2** (Sonnet): o popup `SeletorDeAdicional`, com `<dialog>` nativo, grade, busca e a ficha de tirar em primeiro.
- **Item 3** (Sonnet): o botão `BotaoDeAdicional`, com a miniatura e outra cor quando há escolha.
- **Item 4** (Opus): o modal usa os dois. Carrosséis e selects saíram, e zoom e popup dividem uma camada só, com um
  `pushState`. As regras de escolha não mudaram.
- **Item 5** (Sonnet): adendo 4 no ADR-0009, adendo na D3 do ADR-0004 e dois critérios do escopo da v1.2.
- **Testes na branch inteira:** `npx tsc --noEmit` sem erro, 108 testes passando e `npm run build` sem aviso. O jsdom
  não tem `showModal()`, então o popup dentro do modal só se prova no preview. O "voltar" do celular foi testado pelo Giovanni em
  2026-12-29 e funcionou.
- **Revisor (Opus), rodada 1: BLOQUEADO por um achado, já corrigido.** Nas fotos do popup e do botão, `src` vinha antes
  de `loading="lazy"`; o React grava nessa ordem, e Safari e Firefox baixariam tudo de uma vez. A ordem foi trocada, e
  um teste em cada componente a trava.
- **Ajuste pedido na revisão do PR (Giovanni, 2026-12-29):** o popup deixou de ocupar a tela inteira no celular e
  ganhou a margem de 16 px, o canto e a sombra do modal do produto.
- **Revisor (Opus), rodada 2, a pedido: APROVADO, com duas melhorias, já aplicadas.** O popup não fecha mais quando o
  arraste começa dentro dele, como ao selecionar o texto da busca, e um teste trava isso; e o achado F7 de
  `achados-pre-migracao.md` foi marcado como resolvido.
- **Depois da rodada 2, a pedido do Giovanni:** o popup do balão encolhe até o conteúdo, num commit só dele. O revisor
  não rodou de novo depois disso.
- **Já existia e ficou como estava:** a mesma ordem em `ProductCard`, `ContactCard` e na foto de referência do
  `ExtrasDialog`; e o "avançar" do navegador depois de fechar uma camada, que cai numa entrada vazia do histórico.
- **Decisão respondida:** o popup [pode cobrir o banner de cookies](https://trello.com/c/czi7unJ9) enquanto estiver
  aberto.
- **Decisões pendentes (1):** [o popup do balão deve encolher até o conteúdo](https://trello.com/c/fiXE9hwg), em vez
  de ocupar a altura toda? O código já encolhe; falta a confirmação no preview, antes do merge.
