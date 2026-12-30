// Fluxo 3: recarregar com o produto aberto e um filtro ativo. O esperado muda com a migração
// (ADR-0009, adendo 2, A, e adendo 5, A), por isso há uma versão para cada base e só uma roda.

import type { Product } from "../../src/data/products";
import { categoriaComVariosItens, DISPONIVEIS, type CategoriaDeTeste } from "../apoio/catalogo";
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

/** Aonde uma seta leva: ao próximo da lista ou, a partir do último, ao anterior. */
function setaDoVizinho(lista: Product[], produto: Product) {
  const posicao = lista.indexOf(produto);
  const temProximo = posicao < lista.length - 1;
  const vizinho = lista[temProximo ? posicao + 1 : posicao - 1];
  return { vizinho, rotulo: `${temProximo ? "Ver próximo" : "Ver anterior"}: ${vizinho.name}` };
}

/**
 * Busca que acha pelo menos dois disponíveis da categoria, mas não todos: uma palavra do nome de um
 * deles, que também vem na resposta. Como no site, a busca olha o nome e a descrição.
 *
 * O vizinho dele na busca não é vizinho na categoria: seta que ignorasse a busca iria a outro.
 */
function buscaNaCategoria({ produtos, disponiveis }: CategoriaDeTeste) {
  const porNome = [...disponiveis].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  for (const produto of disponiveis) {
    for (const termo of produto.name.split(/\s+/).filter((palavra) => palavra.length >= 4)) {
      const achados = produtos.filter((p) =>
        [p.name, p.description].some((t) => t.toLowerCase().includes(termo.toLowerCase())),
      );
      const lista = porNome.filter((p) => achados.includes(p));
      if (lista.length < 2) continue;
      const { vizinho } = setaDoVizinho(lista, produto);
      if (Math.abs(porNome.indexOf(vizinho) - porNome.indexOf(produto)) > 1) {
        return { termo, produto, achados };
      }
    }
  }
  throw new Error("Nenhuma palavra dos nomes separa parte da categoria para a busca.");
}

test("recarregar mostra o produto em modo página, as setas andam na lista da query, e o X devolve essa lista", async ({
  page,
}) => {
  test.skip(BASE !== "next", "Só existe depois da migração para o Next.");

  const daCategoria = categoriaComVariosItens();
  const { termo, produto, achados } = buscaNaCategoria(daCategoria);
  const filtros: FiltrosDaUrl = {
    category: daCategoria.categoria,
    sortOrder: "name",
    search: termo,
  };
  const cartoes = page.getByTestId("product-card");
  const titulos = cartoes.getByRole("heading");

  await page.goto(urls.catalogo(filtros));
  await expect(titulos).toHaveCount(achados.length);
  const nomes = await titulos.allTextContents();

  await abrirProduto(page, produto);
  await esperarUrl(page, urls.produto(produto, filtros));

  await page.reload();
  await expect(page.getByRole("heading", { name: produto.name, exact: true })).toBeVisible();
  await esperarUrl(page, urls.produto(produto, filtros));
  await expect(cartoes).toHaveCount(0);

  // As setas andam nos disponíveis, na ordem da grade.
  const lista = nomes.flatMap((nome) =>
    achados.filter((p) => p.name === nome && DISPONIVEIS.includes(p)),
  );
  const { vizinho, rotulo } = setaDoVizinho(lista, produto);
  // Pelo rótulo, e não pelo papel: na Next a seta pode ser um link.
  await page.getByLabel(rotulo, { exact: true }).click();
  await expect(page.getByRole("heading", { name: vizinho.name, exact: true })).toBeVisible();
  await esperarUrl(page, urls.produto(vizinho, filtros));

  await page.getByLabel("Fechar", { exact: true }).click();
  await esperarUrl(page, urls.catalogo(filtros));
  await expect(titulos).toHaveText(nomes);
});
