// Fluxo 2: o "voltar" do celular fecha o que está aberto e nunca tira o cliente do site.

import type { Page } from "@playwright/test";
import type { Product } from "../../src/data/products";
import { buqueComAdicionais, categoriaComVariosItens, DISPONIVEIS, TODOS } from "../apoio/catalogo";
import { abrirCarrinho, abrirProduto, carrinho, dialogoDoProduto } from "../apoio/tela";
import { expect, test } from "../apoio/teste";
import { esperarUrl, urls, type FiltrosDaUrl } from "../contrato/urls";

// De onde o cliente veio. Sem esta página no histórico, um "voltar" a mais não teria para onde
// sair e passaria despercebido.
const PAGINA_ANTERIOR = "data:text/html,<h1>Antes do site</h1>";

const titulosDaGrade = (page: Page) => page.getByTestId("product-card").getByRole("heading");

/** Chega de fora ao catálogo filtrado e devolve os produtos na ordem em que a grade os mostra. */
async function chegarAoCatalogo(page: Page, filtros: FiltrosDaUrl): Promise<Product[]> {
  await page.goto(PAGINA_ANTERIOR);
  await page.goto(urls.catalogo(filtros));

  const daCategoria = TODOS.filter((p) => p.category === filtros.category);
  await expect(titulosDaGrade(page)).toHaveCount(daCategoria.length);
  return (await titulosDaGrade(page).allTextContents()).map((nome) => {
    const produto = daCategoria.find((p) => p.name === nome);
    if (!produto) throw new Error(`"${nome}" está na grade, mas não é da categoria filtrada.`);
    return produto;
  });
}

/** Nada aberto por cima, e a mesma lista de antes, com o filtro ainda na URL. */
async function esperarSoOCatalogo(page: Page, filtros: FiltrosDaUrl, grade: Product[]) {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(titulosDaGrade(page)).toHaveText(grade.map((p) => p.name));
  await esperarUrl(page, urls.catalogo(filtros));
}

/**
 * Só agora o "voltar" sai do site. Prova que os anteriores gastaram uma entrada cada um e que
 * nenhuma sobrou no histórico.
 */
async function esperarQueOProximoVoltarSaia(page: Page) {
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Antes do site" })).toBeVisible();
}

/**
 * Três disponíveis seguidos na grade. Prefere três com um esgotado no meio, que as setas têm
 * de pular; se não houver esgotado, servem quaisquer três.
 */
function tresSeguidos(grade: Product[]): Product[] {
  const disponiveis = grade.filter((p) => DISPONIVEIS.includes(p));
  const trios = disponiveis.slice(2).map((_, i) => disponiveis.slice(i, i + 3));
  const pulaEsgotado = ([a, , c]: Product[]) => grade.indexOf(c) - grade.indexOf(a) > 2;
  return trios.find(pulaEsgotado) ?? trios[0];
}

test("voltar fecha o produto de uma vez, sem desfazer as trocas pelas setas", async ({ page }) => {
  // Ordem por nome: assim o vizinho na tela não é o vizinho no arquivo de produtos.
  const filtros: FiltrosDaUrl = {
    category: categoriaComVariosItens().categoria,
    sortOrder: "name",
  };
  const grade = await chegarAoCatalogo(page, filtros);
  const [primeiro, segundo, terceiro] = tresSeguidos(grade);

  await abrirProduto(page, primeiro);
  await esperarUrl(page, urls.produto(primeiro, filtros));

  let aberto = primeiro;
  for (const vizinho of [segundo, terceiro]) {
    // Por rótulo, e não por papel: na base Next a seta pode ser um link.
    await dialogoDoProduto(page, aberto)
      .getByLabel(`Ver próximo: ${vizinho.name}`, { exact: true })
      .click();
    await expect(dialogoDoProduto(page, vizinho)).toBeVisible();
    await esperarUrl(page, urls.produto(vizinho, filtros));
    aberto = vizinho;
  }

  await page.goBack();
  await esperarSoOCatalogo(page, filtros, grade);

  await esperarQueOProximoVoltarSaia(page);
});

test("com o popup de plaquinha aberto, voltar fecha só o popup e depois o produto", async ({
  page,
}) => {
  const produto = buqueComAdicionais();
  const filtros: FiltrosDaUrl = { category: produto.category };
  const grade = await chegarAoCatalogo(page, filtros);

  const dialogo = await abrirProduto(page, produto);
  await dialogo.getByRole("button", { name: /^Adicionar plaquinha/ }).click();
  const popup = page.getByRole("dialog", { name: "Plaquinha", exact: true });
  await expect(popup).toBeVisible();
  // Aberto com `showModal()`, que o jsdom dos testes de unidade não tem.
  expect(await popup.evaluate((el) => el.matches(":modal"))).toBe(true);

  await page.goBack();
  await expect(popup).toBeHidden();
  await expect(dialogo).toBeVisible();
  await esperarUrl(page, urls.produto(produto, filtros));

  await page.goBack();
  await esperarSoOCatalogo(page, filtros, grade);

  await esperarQueOProximoVoltarSaia(page);
});

test("voltar fecha o carrinho, e no checkout cai no catálogo", async ({ page }) => {
  const { categoria, disponiveis } = categoriaComVariosItens();
  const filtros: FiltrosDaUrl = { category: categoria };
  const grade = await chegarAoCatalogo(page, filtros);

  // Adicionar troca o produto pelo carrinho: voltar não pode reabrir o produto.
  const dialogo = await abrirProduto(page, disponiveis[0]);
  await dialogo.getByRole("button", { name: "Adicionar ao carrinho", exact: true }).click();
  await expect(carrinho(page)).toBeVisible();
  await esperarUrl(page, urls.carrinho(filtros));

  await page.goBack();
  await esperarSoOCatalogo(page, filtros, grade);

  // O checkout toma o lugar do carrinho: voltar não pode reabrir o carrinho.
  const painel = await abrirCarrinho(page);
  const finalizar = { name: "Finalizar pedido" };
  await painel.getByRole("button", finalizar).or(painel.getByRole("link", finalizar)).click();
  await expect(page.getByRole("heading", finalizar)).toBeVisible();
  await esperarUrl(page, urls.checkout(filtros));

  await page.goBack();
  await expect(page.getByRole("heading", finalizar)).toBeHidden();
  await esperarSoOCatalogo(page, filtros, grade);

  await esperarQueOProximoVoltarSaia(page);
});
