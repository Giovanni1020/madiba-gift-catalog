// Fluxo 1: filtrar, ordenar e buscar no catálogo, com a URL acompanhando só o que saiu do padrão.

import type { Page } from "@playwright/test";
import { activePromo, priceFrom, type Product } from "../../src/data/products";
import { categoriaComVariosItens, produtoSimples, TODOS } from "../apoio/catalogo";
import { abrirFiltros } from "../apoio/tela";
import { expect, HOJE, test } from "../apoio/teste";
import { esperarUrl, linkCompartilhado, urls } from "../contrato/urls";

type Comparar = (a: Product, b: Product) => number;

// O preço que o card anuncia: com variantes, é o da mais barata.
const porMenorPreco: Comparar = (a, b) => priceFrom(a, HOJE) - priceFrom(b, HOJE);
const porMaiorPreco: Comparar = (a, b) => priceFrom(b, HOJE) - priceFrom(a, HOJE);
const porNome: Comparar = (a, b) => a.name.localeCompare(b.name, "pt-BR");

// Regra da vitrine: promoção ativa primeiro, depois "Popular", depois o resto.
const destaque = (p: Product) => (activePromo(p, HOJE) ? 2 : p.featured ? 1 : 0);

/**
 * Nomes na ordem em que a grade deve mostrá-los: a ordenação escolhida (sem ela, a do arquivo)
 * dentro de cada grupo de destaque.
 */
const naVitrine = (produtos: readonly Product[], comparar: Comparar = () => 0) =>
  [...produtos]
    .sort((a, b) => destaque(b) - destaque(a) || comparar(a, b))
    .map((p) => p.name);

/** A busca olha o nome e a descrição, sem diferenciar maiúsculas. */
const queCasam = (produtos: readonly Product[], termo: string) =>
  produtos.filter((p) =>
    [p.name, p.description].some((texto) => texto.toLowerCase().includes(termo.toLowerCase())),
  );

/** Palavra de algum nome que acha pelo menos dois produtos da lista, mas não todos. */
function termoDeBusca(produtos: readonly Product[]): string {
  const termo = produtos
    .flatMap((p) => p.name.split(/\s+/))
    .filter((palavra) => palavra.length >= 4)
    .find((palavra) => {
      const achados = queCasam(produtos, palavra).length;
      return achados >= 2 && achados < produtos.length;
    });
  if (!termo) throw new Error("Nenhuma palavra dos nomes separa parte da lista para a busca.");
  return termo;
}

/** A grade mostra exatamente estes produtos, nesta ordem. */
async function esperarGrade(page: Page, nomes: string[]): Promise<void> {
  await expect(page.getByTestId("product-card").getByRole("heading")).toHaveText(nomes);
}

const botaoDaCategoria = (page: Page, rotulo: string) =>
  page
    .getByRole("group", { name: "Filtrar por categoria" })
    .getByRole("button", { name: rotulo, exact: true });

const ordenacao = (page: Page) => page.getByLabel("Ordenar", { exact: true });
const busca = (page: Page) => page.getByRole("searchbox", { name: "Buscar produtos" });

async function abrirCatalogo(page: Page): Promise<void> {
  await page.goto(urls.catalogo());
  await abrirFiltros(page);
  await esperarGrade(page, naVitrine(TODOS));
}

test("escolher uma categoria filtra a grade, e voltar a todos limpa a URL", async ({ page }) => {
  const { categoria, rotulo, produtos } = categoriaComVariosItens();
  await abrirCatalogo(page);

  await botaoDaCategoria(page, rotulo).click();

  await expect(botaoDaCategoria(page, rotulo)).toHaveAttribute("aria-pressed", "true");
  await esperarGrade(page, naVitrine(produtos));
  await esperarUrl(page, urls.catalogo({ category: categoria }));

  await botaoDaCategoria(page, "Todos").click();

  await esperarGrade(page, naVitrine(TODOS));
  await esperarUrl(page, urls.catalogo());
});

test("ordenar muda a ordem da grade, e a ordem padrão sai da URL", async ({ page }) => {
  const ordens = [
    { opcao: "Menor preço", sortOrder: "price-asc", comparar: porMenorPreco },
    { opcao: "Maior preço", sortOrder: "price-desc", comparar: porMaiorPreco },
    { opcao: "Nome A–Z", sortOrder: "name", comparar: porNome },
  ] as const;
  await abrirCatalogo(page);

  for (const { opcao, sortOrder, comparar } of ordens) {
    const esperados = naVitrine(TODOS, comparar);
    // Sem isto, uma ordenação que não fizesse nada passaria.
    expect(esperados).not.toEqual(naVitrine(TODOS));

    await ordenacao(page).selectOption({ label: opcao });

    await esperarGrade(page, esperados);
    await esperarUrl(page, urls.catalogo({ sortOrder }));
  }

  await ordenacao(page).selectOption({ label: "Padrão" });

  await esperarGrade(page, naVitrine(TODOS));
  await esperarUrl(page, urls.catalogo());
});

test("buscar filtra a grade, e a busca vazia sai da URL", async ({ page }) => {
  const termo = produtoSimples().name;
  const achados = queCasam(TODOS, termo);
  expect(achados.length).toBeLessThan(TODOS.length);
  await abrirCatalogo(page);

  await busca(page).fill(termo);

  await esperarGrade(page, naVitrine(achados));
  await esperarUrl(page, urls.catalogo({ search: termo }));

  await busca(page).fill("");

  await esperarGrade(page, naVitrine(TODOS));
  await esperarUrl(page, urls.catalogo());
});

test("recarregar a página mantém os filtros na tela e na URL", async ({ page }) => {
  const { categoria, rotulo, produtos } = categoriaComVariosItens();
  const termo = termoDeBusca(produtos);
  const esperados = naVitrine(queCasam(produtos, termo), porMaiorPreco);
  const url = urls.catalogo({ category: categoria, sortOrder: "price-desc", search: termo });
  await abrirCatalogo(page);

  await botaoDaCategoria(page, rotulo).click();
  await ordenacao(page).selectOption({ label: "Maior preço" });
  await busca(page).fill(termo);
  await esperarGrade(page, esperados);
  await esperarUrl(page, url);

  await page.reload();
  await abrirFiltros(page);

  await esperarGrade(page, esperados);
  await expect(botaoDaCategoria(page, rotulo)).toHaveAttribute("aria-pressed", "true");
  await expect(ordenacao(page)).toHaveValue("price-desc");
  await expect(busca(page)).toHaveValue(termo);
  await esperarUrl(page, url);
});

test("link com categoria que não existe mostra o catálogo inteiro e limpa a URL", async ({
  page,
}) => {
  await page.goto(linkCompartilhado({ categoria: "xyz" }));
  await abrirFiltros(page);

  await esperarGrade(page, naVitrine(TODOS));
  await expect(botaoDaCategoria(page, "Todos")).toHaveAttribute("aria-pressed", "true");
  await esperarUrl(page, urls.catalogo());
});
