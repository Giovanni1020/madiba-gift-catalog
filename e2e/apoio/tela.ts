// O que se faz na tela em mais de um roteiro. Só rótulos, papéis e data-testid: nenhuma
// classe de CSS e nenhuma URL (essas moram em ../contrato/urls.ts).

import type { Locator, Page } from "@playwright/test";
import type { BalaoOption, PlaquinhaOption } from "../../src/data/adicionais";
import type { Product } from "../../src/data/products";
import { abreDialogo } from "./catalogo";
import { expect } from "./teste";

/** Mostra categorias e ordenação. No celular ficam recolhidas; no desktop não há o que abrir. */
export async function abrirFiltros(page: Page): Promise<void> {
  await expect(page.getByRole("searchbox", { name: "Buscar produtos" })).toBeVisible();
  const mostrar = page.getByRole("button", { name: "Mostrar filtros e ordenação" });
  if (await mostrar.isVisible()) await mostrar.click();
  await expect(page.getByRole("group", { name: "Filtrar por categoria" })).toBeVisible();
}

/** Card do produto na grade, disponível ou esgotado. */
export const cartaoDoProduto = (page: Page, produto: Product): Locator =>
  page
    .getByTestId("product-card")
    .filter({ has: page.getByRole("heading", { name: produto.name, exact: true }) });

/** Diálogo do produto aberto. */
export const dialogoDoProduto = (page: Page, produto: Product): Locator =>
  page.getByRole("dialog", { name: produto.name, exact: true });

/** Clica no card, com o catálogo já aberto, e devolve o diálogo do produto. */
export async function abrirProduto(page: Page, produto: Product): Promise<Locator> {
  if (!abreDialogo(produto)) {
    throw new Error(`"${produto.name}" não abre diálogo: o clique no card põe direto no carrinho.`);
  }
  await cartaoDoProduto(page, produto).click();
  const dialogo = dialogoDoProduto(page, produto);
  await expect(dialogo).toBeVisible();
  return dialogo;
}

/** Painel do carrinho. Fechado, conta como escondido: confira com `toBeHidden`. */
export const carrinho = (page: Page): Locator =>
  page.getByRole("dialog", { name: "Carrinho de compras" });

/**
 * Abre o carrinho pelo botão flutuante e devolve o painel. Depois de adicionar um produto ele
 * já abre sozinho: nesse caso use `carrinho(page)`.
 */
export async function abrirCarrinho(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: /^Abrir carrinho/ }).click();
  await expect(carrinho(page)).toBeVisible();
  return carrinho(page);
}

// Com o popup aberto há dois elementos de papel `dialog`, o dele e o do produto: por isso a
// busca pelo nome. O nome do modelo é exato porque "Te Amo" também está em "Te Amo Mãe".
async function escolherNoPopup(
  page: Page,
  titulo: "Plaquinha" | "Balão",
  modelo: string | null,
): Promise<void> {
  const rotulo = titulo.toLowerCase();
  const semEscolha = page.getByRole("button", { name: `Adicionar ${rotulo} Ver os` });
  const comEscolha = (nome = "") => page.getByRole("button", { name: `${titulo}: ${nome}` });

  await semEscolha.or(comEscolha()).click();
  const popup = page.getByRole("dialog", { name: titulo, exact: true });
  await popup.getByRole("button", { name: modelo ?? `Sem ${rotulo}`, exact: true }).click();
  await expect(popup).toBeHidden();

  // Fechar o popup chama `history.back()`, que é assíncrono, e o CartContext fecha o carrinho
  // em qualquer `popstate`. Sem esta espera, o passo seguinte do teste disputa com ele.
  await page.waitForFunction(() => !window.history.state?.camada);
  await expect(modelo ? comEscolha(`${modelo}.`) : semEscolha).toBeVisible();
}

/** Com o produto aberto, escolhe a plaquinha pelo popup. `null` tira a escolhida. */
export const escolherPlaquinha = (page: Page, modelo: PlaquinhaOption | null) =>
  escolherNoPopup(page, "Plaquinha", modelo);

/** Com o produto aberto, escolhe o balão pelo popup. `null` tira o escolhido. */
export const escolherBalao = (page: Page, modelo: BalaoOption | null) =>
  escolherNoPopup(page, "Balão", modelo);
