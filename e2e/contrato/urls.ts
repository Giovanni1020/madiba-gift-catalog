// Dicionário de URL das duas bases: `cra` (a de hoje) e `next` (a da migração, ADR-0009).
// É o ÚNICO lugar da suíte que conhece caminho e query: roteiro nenhum escreve URL na mão.
//
// Os tokens estão escritos aqui, e não importados de filterParams.ts, de propósito: link já
// compartilhado não pode quebrar, então mudar um token no site tem de derrubar a suíte.

import { expect, type Page } from "@playwright/test";
import type { Category, Product } from "../../src/data/products";
import type { Filters, SortOrder } from "../../src/hooks/filterParams";

/** Filtros da tela, com os valores internos do site. O que faltar está no padrão. */
export type FiltrosDaUrl = Partial<Filters>;

interface Contrato {
  /** Catálogo, com ou sem filtros. */
  catalogo(filtros?: FiltrosDaUrl): string;
  /** Produto aberto a partir do catálogo com estes filtros. */
  produto(produto: Pick<Product, "id" | "slug">, filtros?: FiltrosDaUrl): string;
  /** Carrinho aberto sobre o catálogo com estes filtros. */
  carrinho(filtros?: FiltrosDaUrl): string;
  /** Checkout aberto a partir do catálogo com estes filtros. */
  checkout(filtros?: FiltrosDaUrl): string;
}

const ORDEM: Record<Exclude<SortOrder, "default">, string> = {
  "price-asc": "menor-preco",
  "price-desc": "maior-preco",
  name: "nome",
};

const CATEGORIA_CRA: Record<Category, string> = {
  buques: "buques",
  "buques-cetim": "buques-cetim",
  cestas: "cestas",
  doces: "doces",
  misc: "misc",
};

// Adendo 3, C: na base Next o token de "Diversos" é em português.
const CATEGORIA_NEXT: Record<Category, string> = { ...CATEGORIA_CRA, misc: "diversos" };

// Valor vazio ou ausente fica fora: a URL do site omite o que está no padrão.
function montarQuery(partes: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [nome, valor] of Object.entries(partes)) {
    if (valor) params.set(nome, valor);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

const tokenDaCategoria = (tokens: Record<Category, string>, { category }: FiltrosDaUrl) =>
  category && category !== "todos" ? tokens[category] : undefined;

const ordemEBusca = ({ sortOrder, search }: FiltrosDaUrl) => ({
  ordem: sortOrder && sortOrder !== "default" ? ORDEM[sortOrder] : undefined,
  q: search?.trim(),
});

// Uma página só: tudo é query sobre `/`. Carrinho e checkout não aparecem na URL.
const catalogoCra = (filtros: FiltrosDaUrl = {}, item?: number) =>
  "/" +
  montarQuery({
    categoria: tokenDaCategoria(CATEGORIA_CRA, filtros),
    ...ordemEBusca(filtros),
    item: item?.toString(),
  });

// Categoria, ordem e busca, tudo na query: fora das páginas de lista, a categoria é contexto de
// navegação, e não rota (adendo 2, B; adendo 5, B).
const contextoNext = (filtros: FiltrosDaUrl) =>
  montarQuery({ categoria: tokenDaCategoria(CATEGORIA_NEXT, filtros), ...ordemEBusca(filtros) });

const CONTRATOS: Record<"cra" | "next", Contrato> = {
  cra: {
    catalogo: (filtros) => catalogoCra(filtros),
    produto: (produto, filtros) => catalogoCra(filtros, produto.id),
    carrinho: (filtros) => catalogoCra(filtros),
    checkout: (filtros) => catalogoCra(filtros),
  },
  next: {
    // Categoria é rota (D10); ordem e busca continuam na query.
    catalogo: (filtros = {}) =>
      `/${tokenDaCategoria(CATEGORIA_NEXT, filtros) ?? ""}${montarQuery(ordemEBusca(filtros))}`,
    produto: (produto, filtros = {}) => `/produto/${produto.slug}${contextoNext(filtros)}`,
    carrinho: (filtros = {}) => `/carrinho${contextoNext(filtros)}`,
    checkout: () => "/checkout", // sempre limpo (adendo 5, C)
  },
};

function contratoDaBase(): Contrato {
  const base = process.env.E2E_BASE || "cra";
  if (base !== "cra" && base !== "next") {
    throw new Error(`E2E_BASE deve ser "cra" ou "next", e não "${base}".`);
  }
  return CONTRATOS[base];
}

/**
 * URLs da base em teste (`E2E_BASE`, padrão `cra`). Servem para abrir
 * (`page.goto(urls.catalogo({ category: "buques" }))`) e para conferir (`esperarUrl`).
 */
export const urls: Contrato = contratoDaBase();

/**
 * Link de entrada no formato `/?categoria=…&ordem=…&q=…&item=…`, que já circula no WhatsApp e
 * vale nas duas bases (a Next responde 301: D4 e D10). Recebe os tokens crus, inclusive
 * inválidos, para testar link antigo ou estragado. Para o endereço normal, use `urls`.
 */
export function linkCompartilhado(partes: {
  categoria?: string;
  ordem?: string;
  busca?: string;
  item?: number | string;
}): string {
  const { categoria, ordem, busca, item } = partes;
  return "/" + montarQuery({ categoria, ordem, q: busca, item: item?.toString() });
}

// Caminho + query com os parâmetros em ordem alfabética, sem o servidor.
function normalizar(url: string): string {
  const { pathname, searchParams } = new URL(url, "http://qualquer");
  searchParams.sort();
  return `${pathname}?${searchParams}`;
}

/**
 * Espera a página chegar à URL, sem depender da ordem dos parâmetros. Compara tudo: um
 * parâmetro a mais ou a menos reprova.
 */
export async function esperarUrl(page: Page, esperada: string): Promise<void> {
  await expect
    .poll(() => normalizar(page.url()), { message: `a URL deveria ser ${esperada}` })
    .toBe(normalizar(esperada));
}
