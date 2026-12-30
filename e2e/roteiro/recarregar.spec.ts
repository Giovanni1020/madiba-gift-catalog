// Fluxo 3: recarregar com o produto aberto e um filtro ativo. O esperado muda com a migração
// (ADR-0009, adendo 2, A), por isso há uma versão para cada base e só uma delas roda.

import { categoriaComVariosItens, DISPONIVEIS } from "../apoio/catalogo";
import { abrirProduto, dialogoDoProduto } from "../apoio/tela";
import { expect, test } from "../apoio/teste";
import { esperarUrl, urls, type FiltrosDaUrl } from "../contrato/urls";

const BASE = process.env.E2E_BASE || "cra"; // o urls.ts já recusa qualquer outro valor

test(
  "recarregar reabre o diálogo, e as setas andam na lista filtrada",
  { tag: "@expira-na-migracao" },
  async ({ page }) => {
    test.skip(BASE !== "cra", "Na base Next vale a versão em modo página.");

    const { categoria, produtos } = categoriaComVariosItens();
    // Ordem por nome: assim o vizinho na tela não é o vizinho no arquivo de produtos.
    const filtros: FiltrosDaUrl = { category: categoria, sortOrder: "name" };
    await page.goto(urls.catalogo(filtros));

    const titulos = page.getByTestId("product-card").getByRole("heading");
    await expect(titulos).toHaveCount(produtos.length);
    const nomes = await titulos.allTextContents();
    // Os dois últimos da grade: depois do último, a lista filtrada acaba e a do site não.
    const [penultimo, ultimo] = nomes
      .flatMap((nome) => DISPONIVEIS.filter((p) => p.name === nome))
      .slice(-2);

    await abrirProduto(page, penultimo);
    await esperarUrl(page, urls.produto(penultimo, filtros));

    await page.reload();
    await expect(dialogoDoProduto(page, penultimo)).toBeVisible();
    await esperarUrl(page, urls.produto(penultimo, filtros));
    await expect(titulos).toHaveText(nomes);

    await dialogoDoProduto(page, penultimo)
      .getByRole("button", { name: `Ver próximo: ${ultimo.name}`, exact: true })
      .click();
    await expect(dialogoDoProduto(page, ultimo)).toBeVisible();
    await esperarUrl(page, urls.produto(ultimo, filtros));
    await expect(page.getByRole("button", { name: "Ver próximo" })).toHaveCount(0);

    await dialogoDoProduto(page, ultimo)
      .getByRole("button", { name: `Ver anterior: ${penultimo.name}`, exact: true })
      .click();
    await expect(dialogoDoProduto(page, penultimo)).toBeVisible();
    await esperarUrl(page, urls.produto(penultimo, filtros));
  },
);

test("recarregar mostra o produto em modo página, e o X leva à categoria", async ({ page }) => {
  test.skip(BASE !== "next", "Só existe depois da migração para o Next.");

  const { categoria, disponiveis, produtos } = categoriaComVariosItens();
  const filtros: FiltrosDaUrl = { category: categoria };
  const [produto] = disponiveis;
  const cartoes = page.getByTestId("product-card");

  await page.goto(urls.catalogo(filtros));
  await abrirProduto(page, produto);
  await esperarUrl(page, urls.produto(produto, filtros));

  await page.reload();
  await expect(page.getByRole("heading", { name: produto.name, exact: true })).toBeVisible();
  await esperarUrl(page, urls.produto(produto, filtros));
  await expect(cartoes).toHaveCount(0);

  await page.getByLabel("Fechar", { exact: true }).click();
  await esperarUrl(page, urls.catalogo(filtros));
  await expect(cartoes).toHaveCount(produtos.length);
});
