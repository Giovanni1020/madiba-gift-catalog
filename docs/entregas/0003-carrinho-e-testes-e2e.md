# Entrega 0003: carrinho que sobrevive ao recarregar e testes de ponta a ponta

Fecha os cards [#48](https://trello.com/c/uAdAoyt9) (carrinho), [#50](https://trello.com/c/yVZhUrw7)
(Playwright) e [#41](https://trello.com/c/qy8cc64S) (os cinco fluxos). É o último **código obrigatório**
antes do scaffold do Next: os cinco fluxos são o item 1 do [`escopo-v1.2.md`](../escopo-v1.2.md), e o
carrinho entra antes deles para já nascer coberto.

**Ordem:** roda depois da [0004](0004-seletor-de-plaquinha-e-balao.md), que já está na `main`. Os testes
nascem em cima do popup de plaquinha e balão, e não dos `<select>` antigos.

```yaml
entrega: 0003
titulo: Carrinho que sobrevive ao recarregar, limite de 10 itens e testes de ponta a ponta
data: 2026-12-29
branch: feat/carrinho-e-testes-e2e
base: main
card: "https://trello.com/c/EaXqExVc"   # junta os cards #48, #50 e #41; destrava o #63
paralelo: 5
revisao: opus
portao: merge
```

## 1. Itens

| # | Item | Tipo | Complexidade | Modelo | Onda | Depende de | Entradas (arquivos e seções) | Saída esperada | Teste que prova |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Playwright instalado e configurado contra o build de produção, com IDs falsos, rede externa bloqueada, relógio fixo e o contrato de URL das duas bases | chore | alta | opus | 1 | nada | `package.json`; `.gitignore`; `.env.example`; `src/config.ts`; `src/data/products.ts` (tipos, `PRODUCTS`, `basePrice`, `activePromo`); `src/data/adicionais.ts`; `src/components/BotaoDeAdicional.tsx`; `src/components/SeletorDeAdicional.tsx`; `src/hooks/filterParams.ts` (`serializeFilters`); `src/hooks/useConsent.ts` (`KEY`); `docs/achados-pre-migracao.md` (F8 e "Decisões fechadas"); `docs/adr/0009-migracao-nextjs.md` (adendo 2, A a C; adendo 3, C e D) | `package.json` + `package-lock.json` + `.gitignore` + `.env.test` + `playwright.config.ts` + `e2e/tsconfig.json` + `e2e/apoio/teste.ts` + `e2e/apoio/catalogo.ts` + `e2e/apoio/tela.ts` + `e2e/contrato/urls.ts` + `e2e/roteiro/fumaca.spec.ts` | `npx tsc --noEmit -p e2e/tsconfig.json`, `npm run e2e` e `npm test -- --watchAll=false` |
| 2 | Funções puras do carrinho: limite de 10 linhas, gravar e ler de volta com validação | feat | média | sonnet | 2 | 1 | `src/context/CartContext.tsx` (`CartItem`); `src/data/products.ts` (`BuqueExtras`, `CHOCOLATE_OPTIONS`, `PRODUCTS`); `src/data/adicionais.ts` (`PLAQUINHAS`, `BALOES`); `docs/adr/0002-estado-e-persistencia-do-carrinho.md` | `src/context/carrinho.ts` + `src/context/carrinho.test.ts` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 3 | O toast ganha o tipo "aviso", com ícone e cor diferentes do de sucesso | feat | baixa | sonnet | 2 | 1 | `src/components/Toast.tsx`; `src/components/Toast.css`; `src/context/ToastContext.tsx`; `src/components/ExtrasDialog.tsx` (os dois `showToast`, só leitura) | `src/components/Toast.tsx` + `src/components/Toast.css` + `src/context/ToastContext.tsx` + `src/context/ToastContext.test.tsx` | `npx tsc --noEmit` e `npm test -- --watchAll=false` |
| 4 | Fluxo 1: filtro e URL canônica | chore | média | sonnet | 2 | 1 | `e2e/apoio/`; `e2e/contrato/urls.ts`; `src/components/FilterBar.tsx`; `src/hooks/filterParams.ts` | `e2e/roteiro/filtros.spec.ts` | `npx tsc --noEmit -p e2e/tsconfig.json` e `E2E_PORT=4184 npm run e2e -- filtros` |
| 5 | Fluxos 2 e 3: o "voltar" fecha popup, diálogo, carrinho e checkout, e recarregar com o produto aberto | chore | alta | opus | 2 | 1 | `e2e/apoio/`; `e2e/contrato/urls.ts`; `src/App.tsx`; `src/overlayHistory.ts`; `src/components/ExtrasDialog.tsx` (setas, `abrirCamada`, `handleAdd`); `src/hooks/itemNavigation.ts`; `docs/adr/0009-migracao-nextjs.md` (adendo 2, A a C; adendo 4, A) | `e2e/roteiro/voltar.spec.ts` + `e2e/roteiro/recarregar.spec.ts` | `npx tsc --noEmit -p e2e/tsconfig.json` e `E2E_PORT=4185 npm run e2e -- voltar recarregar` |
| 6 | Fluxo 5: recusar os cookies não carrega nenhum script de terceiro | chore | média | opus | 2 | 1 | `e2e/apoio/`; `src/components/ConsentBanner.tsx`; `src/hooks/useConsent.ts`; `src/lib/analytics/metaPixel.ts`; `src/lib/analytics/googleAds.ts`; `docs/achados-pre-migracao.md` (F8) | `e2e/roteiro/consentimento.spec.ts` | `npx tsc --noEmit -p e2e/tsconfig.json` e `E2E_PORT=4186 npm run e2e -- consentimento` |
| 7 | O carrinho sobrevive ao recarregar e para em 10 linhas, com aviso | feat | alta | opus | 3 | 2, 3 | `src/context/carrinho.ts`; `src/context/ToastContext.tsx`; `src/context/CartContext.tsx`; `src/components/ProductCard.tsx` (`handleAdd`); `src/components/ExtrasDialog.tsx` (`handleAdd`, `handlePlaquinha`, `handleTagPersonalizada`); `docs/adr/0009-migracao-nextjs.md` (adendo 2, D) | `src/context/CartContext.tsx` + `src/components/ProductCard.tsx` + `src/components/ExtrasDialog.tsx` + `src/context/CartContext.test.tsx` + `src/context/CartContext.ssr.test.tsx` + `src/components/ProductGrid.test.tsx` + `src/components/ancorasDeTeste.test.tsx` + `src/context/promocaoNaTela.ssr.test.tsx` (ganham o `ToastProvider`) + os outros testes que montam o `CartProvider`, se precisarem limpar o `sessionStorage` | `npx tsc --noEmit`, `npm test -- --watchAll=false`, `npm run build` e `npm run e2e` |
| 8 | Fluxo 4: do carrinho ao link do WhatsApp, passando por um recarregar | chore | alta | opus | 4 | 7 | `e2e/apoio/`; `src/components/CartDrawer.tsx`; `src/components/Checkout.tsx`; `src/components/ExtrasDialog.tsx` (variante, balão, plaquinha, chocolates); `src/data/adicionais.ts`; `src/config.ts`; `src/components/checkoutMessage.test.ts` (para não repetir) | `e2e/roteiro/pedido.spec.ts` | `npx tsc --noEmit -p e2e/tsconfig.json` e `npm run e2e` |
| 9 | Os testes de ponta a ponta rodam sozinhos em todo PR | chore | baixa | sonnet | 4 | 1 | `package.json` (scripts); `playwright.config.ts`; `docs/achados-pre-migracao.md` ("Decisões fechadas", 2) | `.github/workflows/e2e.yml` | `npm run e2e -- fumaca` com `CI=1` e `E2E_PORT=4189` |
| 10 | Registrar nos docs o que foi feito e como rodar | docs | baixa | sonnet | 5 | 1 a 9 | `docs/README.md` (índice); `docs/adr/0002-estado-e-persistencia-do-carrinho.md`; `docs/escopo-v1.md` ("Teto de 10 itens"); `docs/seo.md` (B1; Parte 5, linhas 8 a 10); `docs/achados-pre-migracao.md` (Índice e F8); `docs/entregas/0000-molde.md` (comandos de teste) | os seis docs + `docs/testes-e2e.md` | nenhum (docs) |

### Detalhe por item

Vale para os itens de `src/`: não há Testing Library, e esta entrega não a instala. HTML do servidor com
`renderToString`, `/** @jest-environment node */` e sufixo `.ssr.test.tsx`; navegador com `createRoot` e
`act` de `react`. `test` e `expect` vêm de `@jest/globals`. **Não use `eslint-disable` de
`react-hooks/exhaustive-deps`:** a regra não está ligada e o comentário quebra o build. O jsdom daqui não
tem `showModal()`: em teste unitário, o popup de plaquinha e balão abre pelo atributo `open`.

Vale para os itens de `e2e/`:

- **Cada worker usa a sua porta** (`E2E_PORT`), porque a onda 2 sobe três servidores ao mesmo tempo.
- **Produto se escolhe por critério, nunca por nome ou id fixo**, com as funções de
  `e2e/apoio/catalogo.ts`. Marcar um item como esgotado não pode derrubar a suíte.
- Localize elementos por papel e rótulo (`getByRole`, `getByLabel`), ou pelos `data-testid` que já
  existem. Não mude `src/` para facilitar teste: se faltar âncora, pare e diga qual.
- O roteiro diz o que o cliente faz. **URL só se confere por `e2e/contrato/urls.ts`.**

**Item 1.** Dependências novas, todas de desenvolvimento: `@playwright/test`, `serve` e `dotenv`. Este
item é o único que roda `npm install` na própria worktree. Baixe só o Chromium
(`npx playwright install chromium`). Scripts: `e2e` (`playwright test`) e `e2e:ui`.

- **Servidor.** O `webServer` faz o build e serve o resultado com `serve -s`, em `E2E_PORT` (padrão
  4173). O build vai para `build-e2e/`, com `BUILD_PATH`, para não trocar a pasta `build/` por uma com
  IDs falsos. `reuseExistingServer: false`, **sempre**: reaproveitar um `npm start` aberto rodaria a
  suíte com os IDs reais do `.env.local`.
- **`.env.test`**, versionado, com `REACT_APP_FB_PIXEL_ID` e `REACT_APP_GADS_SEND_TO` falsos e bem
  formados. A config o carrega e passa em `webServer.env`. **Se um dos dois faltar, a config lança
  erro:** sem o valor no ambiente, o Create React App usaria o do `.env.local`. O jest do CRA também lê
  esse arquivo; os 110 testes de hoje passam com os dois IDs preenchidos (conferido em 2026-12-29).
- **Dois projects:** `mobile` (360 × 800, com toque) e `desktop` (1280 × 800), em Chromium, com
  `locale: "pt-BR"` e `timezoneId: "America/Sao_Paulo"`. `testDir` explícito.
- **`apoio/teste.ts`** exporta o `test` que todos os roteiros usam. Ele:
  - fixa o relógio com `page.clock.setFixedTime` em 2027-03-10, 10h, uma quarta-feira. `setFixedTime`
    para só a data; os timers do site continuam andando;
  - bloqueia `connect.facebook.net`, `googletagmanager.com` e `wa.me`, e guarda cada **tentativa**;
  - troca `window.open` por uma função que guarda a URL pedida;
  - grava a recusa dos cookies antes de a página abrir. Com os IDs falsos o banner aparece, e ele
    cobriria os botões. O fluxo 5 desliga essa opção;
  - falha o teste em qualquer erro de console ou exceção da página. A única exceção são os erros de
    carregamento dos três domínios bloqueados.
- **`apoio/catalogo.ts`** importa `PRODUCTS` e escolhe, entre os disponíveis: um produto simples, um buquê
  com adicionais, um com variantes e uma categoria com pelo menos quatro itens. "Com adicionais" é ter
  balão, plaquinha, cartão e chocolates, sem `exclusiveExtras`: hoje são 16. Os modelos saem de `PLAQUINHAS`
  e `BALOES`. Preço esperado sai de `basePrice` com a data do relógio.
- **`apoio/tela.ts`:** abrir os filtros (no celular ficam recolhidos), abrir um produto, abrir o carrinho e escolher
  plaquinha ou balão pelo popup. Três cuidados nesse último:
  - com o popup aberto há **dois** elementos de papel `dialog`; localize pelo nome ("Plaquinha", "Balão");
  - o nome do modelo é exato: "Te Amo" também está em "Te Amo Mãe";
  - só devolva o controle quando `history.state.camada` sumir. Fechar o popup chama `history.back()`, que é
    assíncrono, e o `CartContext` fecha o carrinho em **qualquer** `popstate`. Um clique em "Adicionar ao carrinho"
    antes disso abriria e fecharia o carrinho, e o teste falharia de vez em quando.
- **`contrato/urls.ts`** tem as **duas** bases, `cra` e `next`, escolhidas por `E2E_BASE` (padrão `cra`):
  catálogo com filtros, produto aberto, carrinho e checkout. A `next` segue o adendo 2, A a C, e o
  adendo 3, C (`misc` vira `diversos`). Compare a query sem depender da ordem dos parâmetros.
- **`fumaca.spec.ts`:** o catálogo carrega e mostra produtos nos dois projects.

**Item 2.** Só funções puras, sem React:

- `MAX_LINHAS = 10` e uma função que diz se cabe mais uma linha;
- gravar: o texto guarda **só ids** (produto e variante), quantidade e adicionais, com um número de versão.
  São os adicionais **todos**, inclusive `polaroides` e `tagPersonalizada`: um campo esquecido vira pedido
  incompleto e mais barato. O teste de ida e volta usa todos os campos de `BuqueExtras`, em mais de uma
  linha se for preciso, porque plaquinha e tag personalizada não ficam juntas. Nome e preço não entram, para
  o preço ser sempre o do site atual;
- ler: recebe o texto e a lista de produtos e devolve as linhas. Texto ausente, quebrado ou de outra
  versão devolve carrinho vazio. A **linha inteira** cai se o produto ou a variante não existe mais, se
  está esgotado, se a quantidade não é um inteiro positivo ou se algum adicional não existe mais: plaquinha fora de
  `PLAQUINHAS`, balão fora de `BALOES`, chocolate fora de `CHOCOLATE_OPTIONS`. Cair a
  linha é melhor que mandar um pedido diferente do que o cliente montou. Passou de 10, ficam as 10
  primeiras.

**Item 3.** `showToast` passa a aceitar o tipo, `sucesso` (padrão) ou `aviso`. O aviso troca o "✓" por
"!" e a borda verde pelo rosa da marca que já passa no contraste. A região `aria-live` continua sempre
montada. O `ExtrasDialog` já chama `showToast` em dois lugares, passando só a mensagem: os dois têm de continuar
compilando sem mudança, porque quem edita esse arquivo é o item 7.

**Item 4.** Escolher uma categoria filtra a grade e aparece na URL; ordenar e buscar também; o padrão não
aparece na URL; recarregar mantém os filtros; `?categoria=xyz` mostra o catálogo inteiro e a URL se limpa.

**Item 5.**

- **Fluxo 2:** com filtro ativo, abrir um produto, trocar duas vezes pelas setas e voltar: o diálogo
  fecha, as trocas não são desfeitas uma a uma e o filtro continua. Com o popup de
  plaquinha aberto, o primeiro voltar fecha **só o popup** e o segundo fecha o produto (ADR-0009, adendo 4, A). É o
  único lugar em que isso roda com o `showModal()` de verdade. Depois, voltar com o carrinho aberto
  fecha o carrinho, e voltar no checkout cai no catálogo. Em nenhum caso o cliente sai do site.
- **Fluxo 3:** recarregar com o produto aberto e filtro ativo. No CRA, o diálogo reabre e as setas andam
  na lista filtrada. No Next o esperado é **outro** (adendo 2, A): produto em modo página, sem a grade, e
  o X leva à categoria. Escreva as duas versões agora: a do CRA com a tag `@expira-na-migracao`, e a do
  Next pulada enquanto `E2E_BASE` for `cra`. O escopo exige as duas antes do scaffold.

**Item 6.** O banner aparece para quem não decidiu. **Recusar:** nenhuma tentativa aos domínios da Meta e
do Google, e `window.fbq` e `window.gtag` não existem, inclusive depois de recarregar e adicionar um
produto. **Aceitar:** há tentativa aos dois domínios, e o ID pedido ao Google é o **falso**. Essa última
prova é a trava contra um build com os IDs reais.

**Item 7.**

- **Leitura depois da montagem** (ADR-0009, adendo 2, D): o estado começa vazio e um efeito lê o
  `sessionStorage`. **Só grave depois dessa leitura**, senão o carrinho vazio inicial apaga o salvo.
  `sessionStorage` bloqueado não quebra nada: o carrinho funciona só em memória.
- **Limite:** `addItem` e `addBuque` devolvem se a linha entrou. Com 10 linhas, a 11ª não entra, o
  carrinho não abre e **o `AddToCart` não sai**. Somar quantidade a uma linha que já existe continua
  valendo, com o carrinho cheio ou não.
- **Aviso**, no toast do tipo `aviso`, igual no card e no diálogo: "Seu carrinho já tem 10 itens
  diferentes. Finalize este pedido ou remova um item para adicionar outro." No diálogo, ele **continua
  aberto**, para o cliente não perder o que montou.
- **Os dois avisos que já existem** no diálogo ("Tag personalizada removida…" e "Plaquinha … removida…") passam para o
  tipo `aviso`. Hoje saem com o "✓" verde, que diz sucesso para algo que foi tirado do pedido. O texto não muda.
- **O `ProductCard` passa a usar `useToast`**, que lança erro sem o provider. Três testes montam o card sem ele e
  estão na coluna Saída. No site não muda nada: o `App` já envolve o catálogo no `ToastProvider`.

Os testes provam: recarregar traz tudo de volta, inclusive variante, quantidade e adicionais, com tag
personalizada numa das linhas; esvaziar e recarregar continua vazio; texto quebrado no armazenamento abre
vazio; o HTML do servidor sai vazio; a 11ª linha é recusada nos dois caminhos, com aviso e sem evento.

**Item 8.** Produto simples e buquê com chocolates, balão e plaquinha, os dois últimos escolhidos no popup e
a plaquinha pela busca; mudar a quantidade; remover um; **recarregar e encontrar o carrinho igual**;
preencher o checkout para o dia seguinte do relógio; enviar. Confira o telefone da loja, os nomes (também os
da plaquinha e do balão), o total e a data dentro do link guardado, e que o `min` do campo de data é a data
do relógio. A formatação linha a linha já está em `checkoutMessage.test.ts`: não repita. A escolha de
variante é um teste à parte, pulado com motivo se o catálogo não tiver nenhuma disponível: hoje só um
produto tem.

**Item 9.** Roda em `pull_request` para `main` e `next`, em Ubuntu: `npm ci`, instala o Chromium,
`npm run e2e` e guarda o relatório quando falhar. `permissions: contents: read`, sem segredo nenhum, sem
deploy e sem citar `production`. A primeira execução de verdade é no PR desta entrega.

**Item 10.**

- **`docs/testes-e2e.md`**, novo e no índice: como rodar, `npx playwright install chromium` uma vez por
  máquina, as três camadas, `E2E_PORT` e `E2E_BASE`, e por que nunca usar o `.env.local`.
- **ADR-0002:** o texto fica. Adendo datado no fim: persistência implementada; leitura depois da montagem
  no lugar de "hidratar na inicialização"; o que é gravado; o limite de 10 linhas e o aviso.
- **`escopo-v1.md`:** o teto foi aplicado, e conta **linhas**. Corrija também o motivo: 10 linhas **não**
  garantem os ~2000 caracteres. Medido em 2026-12-29, 10 buquês com balão, cartão e chocolates dão um
  link de cerca de 3.900, e com tudo no máximo, 5.300.
- **`seo.md`:** B1 e as linhas 9 e 10 da Parte 5 viram ✅; a linha 8 deixa de dizer que o #48 está aberto.
- **Achados:** F8 "resolvido na entrega 0003". **Molde:** `npm run e2e` entra na lista de comandos.

### O que olhar na tela (vai para o "Como testar" do PR)

Aparelhos de [`aparelhos-suportados.md`](../aparelhos-suportados.md), no preview da Vercel:

1. **Recarregar:** montar um pedido com um buquê com plaquinha e balão, outro com tag personalizada e um chocolate,
   recarregar e ver tudo de volta, com o mesmo total. Fechar a aba e abrir de novo: carrinho vazio.
2. **Limite:** com 10 itens diferentes, tentar o 11º pelo card e pelo diálogo. O aviso aparece inteiro em
   360 px, sem cobrir o botão, e o diálogo continua aberto.
3. **Aviso de troca:** com uma plaquinha escolhida, marcar a tag personalizada. O aviso sai com "!" e na cor nova.
4. **Link comprido, o mais importante:** com 10 buquês com balão, cartão e chocolates, finalizar no
   iPhone, no Android e dentro do navegador do Instagram. A conversa abre e a mensagem chega **até o
   fim**, com o nome do cliente na última linha. Se cortar, o limite de 10 é alto demais e vira decisão.

## 2. O que fica fora

- **Trilha A da [`seo.md`](../seo.md)** (título, `<h1>`, endereço, textos da loja): entrega 0005. Vem
  antes do scaffold pela Parte 5, mas depende de textos e dados que só a loja tem.
- **Medição inicial (#56):** não é código. Mede o site em `production` e pode ser feita em paralelo.
- **Limpar o carrinho depois do envio:** hoje ele fica, de propósito, para o cliente que não concluiu no
  WhatsApp. Com esta entrega, ele também continua lá depois de recarregar.
- **Guardar os dados do cliente** ("lembrar meus dados", ADR-0002): outra decisão, com consentimento.
- **"Voltar" no Safari do iPhone e zoom sobre o diálogo:** a suíte roda em Chromium. Ficam no QA (#70).
- **Tornar o teste obrigatório para o merge:** é configuração do repositório, e é decisão de gente.
- **Subir para `production`:** só com pedido explícito.

## 3. Estado

_A orquestradora reescreve ao fechar cada onda. É o que permite retomar se a sessão cair._

- As cinco ondas fecharam. Itens fechados: 1 a 10. Itens abertos: nenhum.
- Plano revisto em 2026-12-29, antes de começar, sobre a `main` em `561fd1f1`: entraram o popup de plaquinha e balão
  (0004), a tag personalizada e os avisos que o diálogo já mostra.
- Decisões tomadas no caminho:
  - ao ler o carrinho salvo, a linha também cai se o produto deixou de oferecer um adicional que está nela (mesma
    regra do item 2: cair a linha é melhor que mandar um pedido diferente);
  - o aviso fica 8 s na tela, e não 5 s, porque o texto do limite é comprido;
  - o limite de 10 linhas ganhou também um teste de ponta a ponta, dentro do item 8.
- Respostas das pessoas em 2026-12-30, às quatro decisões da 1ª rodada. Onde divergem dos itens, valem estas:
  - o aviso aparece no topo da tela, longe do botão e do total. O toast de sucesso continua embaixo;
  - com o carrinho cheio, a montagem do buquê não é guardada, e o texto do aviso fica como está;
  - na base Next, o X do produto em página inteira devolve a categoria, a ordem e a busca, o carrinho leva os filtros
    na query e o checkout tem endereço limpo (ADR-0009, adendo 5).

## 4. Resultado

- **Item 1 (Opus):** Playwright contra o build de produção, com IDs falsos, rede externa bloqueada, relógio fixo e o
  contrato de URL das duas bases. Os IDs reais do `.env.local` não entram no build dos testes: conferido.
- **Item 2 (Sonnet, com um ajuste em Sonnet):** `carrinho.ts`, com o limite, a gravação e a leitura com validação.
- **Item 3 (Sonnet):** toast do tipo `aviso`.
- **Itens 4 (Sonnet), 5 e 6 (Opus):** fluxos 1, 2, 3 e 5. A versão Next do fluxo 3 está escrita e pulada: nunca rodou
  num Next de verdade.
- **Item 7 (Opus):** o carrinho volta ao recarregar e para em 10 linhas, com aviso no card e no diálogo.
- **Item 8 (Opus):** fluxo 4, do carrinho ao link do WhatsApp, passando por um recarregar.
- **Item 9 (Sonnet):** workflow `e2e.yml`. A primeira execução no Ubuntu, no PR, passou em 1m31s.
- **Item 10 (Sonnet):** docs, com o guia novo [`testes-e2e.md`](../testes-e2e.md).
- **Testes na branch inteira:** tipos sem erro, 150 unitários, build, e 34 de ponta a ponta (mais 2 pulados, os da
  versão Next), no celular e no desktop.
- **Revisor, 1ª rodada (automática, Opus):** APROVADO, com duas melhorias, já corrigidas: o teste de ordenação passou a
  usar o mesmo preço que o card anuncia, e o guia explica que execuções simultâneas precisam de pastas diferentes.
- **Respostas de 2026-12-30 (dois workers em Opus):** o aviso foi para o topo, a 72 px, abaixo dos botões de fechar, e o
  teste do limite passou a conferir que ele não tapa o botão nem o total. Os filtros da base Next entraram no adendo 5
  do ADR-0009, no contrato de URL e na versão Next do fluxo 3.
- **Revisor, 2ª rodada (a pedido, Opus):** APROVADO, com três melhorias, já corrigidas: a versão Next do fluxo 3 também
  usa as setas, o adendo 5 avisa que o carrinho não volta mais vazio ao recarregar, e o escopo da v1.2 cita o adendo 5
  nos itens 6 e 8.
- **Decisões pendentes (3):**
  - O aviso no topo deve ficar mais estreito, para nunca cobrir o X de fechar o produto?
  - O aviso deve continuar 8 segundos na tela, em vez dos 5 da mensagem de sucesso?
  - Na base Next, fechar o carrinho aberto por link direto deve levar ao catálogo com os filtros?
