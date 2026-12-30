// Fluxo 4: do carrinho ao link do WhatsApp, passando por um recarregar. O texto da mensagem,
// linha a linha, é de checkoutMessage.test.ts: aqui só se confere que o pedido certo chega lá.

import type { Locator, Page } from "@playwright/test";
import { STORE_PHONE } from "../../src/config";
import { buscarAdicionais, PLAQUINHAS, type PlaquinhaOption } from "../../src/data/adicionais";
import {
  CHOCOLATE_OPTIONS,
  EXTRAS_PRICES,
  type Product,
  type ProductVariant,
} from "../../src/data/products";
import {
  buqueComAdicionais,
  emReais,
  MODELOS_DE_BALAO,
  MODELOS_DE_PLAQUINHA,
  precoDe,
  produtoComVariantes,
  produtoSimples,
} from "../apoio/catalogo";
import {
  abrirCarrinho,
  abrirProduto,
  carrinho,
  cartaoDoProduto,
  escolherBalao,
} from "../apoio/tela";
import { expect, HOJE, test } from "../apoio/teste";
import { urls } from "../contrato/urls";

// Escrito aqui, e não importado de src/context/carrinho.ts: mudar o limite tem de reprovar.
const LIMITE_DE_LINHAS = 10;

const AMANHA = new Date(Date.parse(`${HOJE}T00:00:00Z`) + 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

const NOME_DO_CLIENTE = "Cliente de Teste";
// Rótulo do campo e o que se digita nele. Tudo inventado.
const DADOS_DA_ENTREGA = {
  "Nome *": NOME_DO_CLIENTE,
  "Telefone (WhatsApp) *": "(51) 00000-0000",
  "Quem recebe? *": "Pessoa Fictícia",
  "Cidade *": "Cidade Fictícia",
  "Rua *": "Rua Inventada",
  "Número *": "0",
  "Bairro *": "Bairro Inventado",
};

/** O que se espera de uma linha do carrinho. */
interface Linha {
  produto: Product;
  quantidade: number;
  variante?: ProductVariant;
  /** Preço em centavos, já com todas as unidades daquele adicional. */
  adicionais?: { texto: string; preco: number }[];
}

/** Total em centavos, calculado só com os preços do catálogo: nada aqui vem da tela. */
const totalDe = (linhas: Linha[]) =>
  linhas.reduce((total, { produto, variante, quantidade, adicionais = [] }) => {
    const dosAdicionais = adicionais.reduce((soma, { preco }) => soma + preco, 0);
    return total + quantidade * (precoDe(produto, variante) + dosAdicionais);
  }, 0);

// Os adicionais de uma linha também são itens de lista: só a linha tem o botão de remover.
const linhasDoCarrinho = (page: Page): Locator =>
  carrinho(page)
    .getByRole("listitem")
    .filter({ has: page.getByRole("button", { name: /^Remover / }) });

/** O carrinho aberto tem estas linhas, nesta ordem, com este total, e nada além disso. */
async function esperarCarrinho(page: Page, linhas: Linha[]): Promise<void> {
  await expect(linhasDoCarrinho(page)).toHaveCount(linhas.length);

  for (const [i, { produto, variante, quantidade, adicionais = [] }] of linhas.entries()) {
    const linha = linhasDoCarrinho(page).nth(i);
    await expect(linha.getByText(produto.name, { exact: true })).toBeVisible();
    if (variante) await expect(linha.getByText(variante.label, { exact: true })).toBeVisible();
    await expect(linha.getByText(String(quantidade), { exact: true })).toBeVisible();

    await expect(linha.getByRole("listitem")).toHaveCount(adicionais.length);
    for (const { texto, preco } of adicionais) {
      // O preço vem logo depois do nome: sem ele, "Te Amo" também valeria para "Te Amo Mãe".
      const adicional = linha.getByRole("listitem").filter({ hasText: texto + emReais(preco) });
      await expect(adicional).toHaveCount(1);
    }
  }

  const total = carrinho(page).getByText("Total", { exact: true }).locator("..");
  await expect(total).toContainText(emReais(totalDe(linhas)));
}

/** Fecha pelo X. O carrinho só some no `popstate`, então depois disto o histórico já assentou. */
async function fecharCarrinho(page: Page): Promise<void> {
  await carrinho(page).getByRole("button", { name: "Fechar carrinho" }).click();
  await expect(carrinho(page)).toBeHidden();
}

/** Põe no carrinho o que está montado no diálogo. O carrinho abre sozinho. */
async function adicionarAoCarrinho(page: Page, dialogo: Locator): Promise<void> {
  await dialogo.getByRole("button", { name: "Adicionar ao carrinho", exact: true }).click();
  await expect(carrinho(page)).toBeVisible();
}

/** Recarrega com o carrinho fechado, porque a URL dele muda de uma base para a outra. */
async function recarregarEReabrirCarrinho(page: Page): Promise<void> {
  await fecharCarrinho(page);
  await page.reload();
  await abrirCarrinho(page);
}

/** O aviso está inteiro na tela e não tapa nenhum destes elementos, nem em parte. */
async function esperarSemTapar(
  page: Page,
  aviso: Locator,
  elementos: Record<string, Locator>,
): Promise<void> {
  const bordas = async (alvo: Locator) => {
    const caixa = await alvo.boundingBox();
    if (!caixa) throw new Error(`Sem caixa na tela: ${alvo}`);
    const { x, y, width, height } = caixa;
    return { esquerda: x, topo: y, direita: x + width, base: y + height };
  };

  const a = await bordas(aviso);
  const tela = page.viewportSize()!;
  expect(a.esquerda, "o aviso sai pela esquerda").toBeGreaterThanOrEqual(0);
  expect(a.topo, "o aviso sai por cima").toBeGreaterThanOrEqual(0);
  expect(a.direita, "o aviso sai pela direita").toBeLessThanOrEqual(tela.width);
  expect(a.base, "o aviso sai por baixo").toBeLessThanOrEqual(tela.height);

  for (const [nome, elemento] of Object.entries(elementos)) {
    const e = await bordas(elemento);
    const tapa =
      a.esquerda < e.direita && e.esquerda < a.direita && a.topo < e.base && e.topo < a.base;
    expect(tapa, `o aviso tapa ${nome}`).toBe(false);
  }
}

function chocolateDisponivel() {
  const chocolate = CHOCOLATE_OPTIONS.find((c) => !c.unavailable);
  if (!chocolate) throw new Error("Não há no catálogo chocolate disponível para o teste usar.");
  return chocolate;
}

/** Plaquinha do fim da lista que fica sozinha quando se busca o nome dela. */
function plaquinhaParaBuscar(): PlaquinhaOption {
  const sozinha = (nome: string) => buscarAdicionais(nome, PLAQUINHAS).length === 1;
  const modelo = [...MODELOS_DE_PLAQUINHA].reverse().find(sozinha);
  if (!modelo) throw new Error("Nenhuma plaquinha fica sozinha na busca pelo próprio nome.");
  return modelo;
}

/** Como `escolherPlaquinha`, mas pela busca do popup. */
async function buscarEEscolherPlaquinha(page: Page, modelo: PlaquinhaOption): Promise<void> {
  await page.getByRole("button", { name: /^Adicionar plaquinha/ }).click();
  // Pelo nome: com o popup aberto há dois `dialog`, o dele e o do produto.
  const popup = page.getByRole("dialog", { name: "Plaquinha", exact: true });
  const fichas = popup.getByRole("listitem"); // os modelos e mais a "Sem plaquinha"

  // De todas para uma só: o modelo está à vista por causa da busca, e não por acaso.
  await expect(fichas).toHaveCount(MODELOS_DE_PLAQUINHA.length + 1);
  await popup.getByRole("searchbox", { name: "Buscar pelo nome" }).fill(modelo);
  await expect(fichas).toHaveCount(2);

  await popup.getByRole("button", { name: modelo, exact: true }).click();
  await expect(popup).toBeHidden();
  // Fechar o popup chama `history.back()`, que é assíncrono (ver ../apoio/tela.ts).
  await page.waitForFunction(() => !window.history.state?.camada);
  await expect(page.getByRole("button", { name: `Plaquinha: ${modelo}.` })).toBeVisible();
}

/**
 * Com o carrinho aberto, finaliza o pedido com entrega para amanhã e devolve o que foi para o
 * WhatsApp: o telefone de destino e a mensagem, já decodificada.
 */
async function finalizarPedido(page: Page, janelasPedidas: string[]) {
  const finalizar = { name: "Finalizar pedido" };
  const painel = carrinho(page);
  // Na base Next pode ser um link.
  await painel.getByRole("button", finalizar).or(painel.getByRole("link", finalizar)).click();

  for (const [rotulo, valor] of Object.entries(DADOS_DA_ENTREGA)) {
    await page.getByLabel(rotulo, { exact: true }).fill(valor);
  }

  const dia = page.getByLabel(/^Dia da entrega/);
  await expect(dia).toHaveAttribute("min", HOJE);
  await dia.fill(AMANHA);

  // O primeiro que der para escolher: a loja bloqueia horários em algumas datas.
  const horario = page.getByLabel(/^Horário de entrega/);
  const livre = horario.getByRole("option", { name: " às ", disabled: false }).first();
  await horario.selectOption(await livre.innerText());

  await page.getByRole("button", { name: "Enviar pelo WhatsApp" }).click();
  await expect.poll(() => janelasPedidas, "o site deveria abrir uma aba só").toHaveLength(1);

  const link = new URL(janelasPedidas[0]);
  expect(link.hostname).toBe("wa.me");
  return { telefone: link.pathname.slice(1), mensagem: link.searchParams.get("text") ?? "" };
}

test("o pedido montado sobrevive ao recarregar e chega inteiro ao link do WhatsApp", async ({
  page,
  janelasPedidas,
}) => {
  const simples = produtoSimples();
  const buque = buqueComAdicionais();
  const chocolate = chocolateDisponivel();
  const chocolates = Math.min(2, buque.maxChocolates ?? 0);
  const [balao] = MODELOS_DE_BALAO;
  const plaquinha = plaquinhaParaBuscar();

  const linhaSimples: Linha = { produto: simples, quantidade: 1 };
  const buquePuro: Linha = { produto: buque, quantidade: 1 };
  const buqueCompleto: Linha = {
    produto: buque,
    quantidade: 1,
    adicionais: [
      { texto: `Balão — ${balao}`, preco: EXTRAS_PRICES.balao },
      { texto: `Plaquinha — ${plaquinha}`, preco: EXTRAS_PRICES.plaquinha },
      { texto: `${chocolate.name} ×${chocolates}`, preco: chocolate.price * chocolates },
    ],
  };

  await page.goto(urls.catalogo());

  // O produto simples vai direto para o carrinho, sem diálogo.
  await cartaoDoProduto(page, simples)
    .getByRole("button", { name: `Adicionar ${simples.name} ao carrinho`, exact: true })
    .click();
  await esperarCarrinho(page, [linhaSimples]);
  await fecharCarrinho(page);

  // O mesmo buquê sem adicionais, para sair depois: remover a linha errada muda o pedido.
  await adicionarAoCarrinho(page, await abrirProduto(page, buque));
  await fecharCarrinho(page);

  const dialogo = await abrirProduto(page, buque);
  await escolherBalao(page, balao);
  await buscarEEscolherPlaquinha(page, plaquinha);
  const maisUm = dialogo.getByRole("button", { name: `Adicionar ${chocolate.name}`, exact: true });
  for (let i = 0; i < chocolates; i++) await maisUm.click();
  await adicionarAoCarrinho(page, dialogo);
  await esperarCarrinho(page, [linhaSimples, buquePuro, buqueCompleto]);

  // Quantidades diferentes nas duas linhas que ficam: trocar uma pela outra muda o total.
  const linhas = linhasDoCarrinho(page);
  for (const [i, botao] of [
    [0, "Aumentar quantidade"],
    [0, "Aumentar quantidade"],
    [2, "Aumentar quantidade"],
    [2, "Aumentar quantidade"],
    [2, "Diminuir quantidade"],
  ] as const) {
    await linhas.nth(i).getByRole("button", { name: botao }).click();
  }
  await linhas.nth(1).getByRole("button", { name: `Remover ${buque.name}`, exact: true }).click();

  const pedido: Linha[] = [
    { ...linhaSimples, quantidade: 3 },
    { ...buqueCompleto, quantidade: 2 },
  ];
  await esperarCarrinho(page, pedido);

  await recarregarEReabrirCarrinho(page);
  await esperarCarrinho(page, pedido);

  const { telefone, mensagem } = await finalizarPedido(page, janelasPedidas);
  expect(telefone).toBe(STORE_PHONE);
  expect(mensagem).toContain(`3x ${simples.name} `);
  expect(mensagem).toContain(`2x ${buque.name} `);
  expect(mensagem).toContain(`Balão: ${balao}\n`);
  expect(mensagem).toContain(`Plaquinha: ${plaquinha}\n`);
  expect(mensagem).toContain(`${chocolate.name} x${chocolates}\n`);
  expect(mensagem).toContain(`Total: ${emReais(totalDe(pedido))}`);
  expect(mensagem).toContain(AMANHA.split("-").reverse().join("/"));
  expect(mensagem).toContain(NOME_DO_CLIENTE);
});

test("a variante escolhida sobrevive ao recarregar e vai no link com o preço dela", async ({
  page,
  janelasPedidas,
}) => {
  const produto = produtoComVariantes();
  test.skip(!produto, "Nenhum produto disponível tem variantes no catálogo de hoje.");
  if (!produto?.variants) return; // só para o TypeScript: o skip acima já parou o teste

  // A última, porque a primeira já vem escolhida ao abrir.
  const [variante] = produto.variants.slice(-1);
  const pedido: Linha[] = [{ produto, variante, quantidade: 1 }];

  await page.goto(urls.catalogo());
  const dialogo = await abrirProduto(page, produto);
  const opcao = dialogo
    .getByRole("radiogroup", { name: "Opção do produto" })
    .getByRole("radio")
    .filter({ has: page.getByText(variante.label, { exact: true }) });
  await opcao.click();
  await expect(opcao).toBeChecked();
  await adicionarAoCarrinho(page, dialogo);
  await esperarCarrinho(page, pedido);

  await recarregarEReabrirCarrinho(page);
  await esperarCarrinho(page, pedido);

  const { mensagem } = await finalizarPedido(page, janelasPedidas);
  expect(mensagem).toContain(produto.name);
  expect(mensagem).toContain(variante.label);
  expect(mensagem).toContain(`Total: ${emReais(totalDe(pedido))}`);
});

test("com o carrinho cheio, a 11ª linha é recusada e o diálogo continua como estava", async ({
  page,
}) => {
  test.slow(); // onze idas ao diálogo: perto demais dos 30 s numa máquina lenta

  const buque = buqueComAdicionais();
  const chocolate = chocolateDisponivel();
  const [balao] = MODELOS_DE_BALAO;
  const aviso = page
    .getByRole("status")
    .filter({ hasText: `Seu carrinho já tem ${LIMITE_DE_LINHAS} itens diferentes` });

  await page.goto(urls.catalogo({ category: buque.category }));

  // Buquê entra sempre como linha nova, então o mesmo serve para encher o carrinho.
  for (let linhas = 1; linhas <= LIMITE_DE_LINHAS; linhas++) {
    await adicionarAoCarrinho(page, await abrirProduto(page, buque));
    await expect(linhasDoCarrinho(page)).toHaveCount(linhas);
    await fecharCarrinho(page);
  }
  await expect(aviso).toBeHidden();

  const dialogo = await abrirProduto(page, buque);
  await escolherBalao(page, balao);
  await dialogo.getByRole("button", { name: `Adicionar ${chocolate.name}`, exact: true }).click();
  const adicionar = dialogo.getByRole("button", { name: "Adicionar ao carrinho", exact: true });
  await adicionar.click();

  await expect(aviso).toBeVisible();
  await expect(carrinho(page)).toBeHidden();
  await expect(dialogo).toBeVisible();
  const total = precoDe(buque) + EXTRAS_PRICES.balao + chocolate.price;
  await esperarSemTapar(page, aviso, {
    "o botão de adicionar": adicionar,
    "a linha do total": dialogo.getByText(emReais(total), { exact: true }).locator(".."),
  });
  await expect(dialogo.getByRole("button", { name: `Balão: ${balao}.` })).toBeVisible();
  // Só dá para tirar um chocolate que está escolhido.
  const menosUm = dialogo.getByRole("button", { name: `Remover ${chocolate.name}`, exact: true });
  await expect(menosUm).toBeEnabled();

  await dialogo.getByLabel("Fechar", { exact: true }).click();
  await expect(dialogo).toBeHidden();
  await abrirCarrinho(page);
  const cheio = Array.from({ length: LIMITE_DE_LINHAS }, () => ({ produto: buque, quantidade: 1 }));
  await esperarCarrinho(page, cheio);
});
