// Escolhe os produtos dos testes a partir do catálogo de verdade, sempre entre os
// disponíveis. Nunca nome ou id fixo: marcar um item como esgotado não pode derrubar a suíte.

import { BALOES, PLAQUINHAS } from "../../src/data/adicionais";
import {
  basePrice,
  CATEGORY_LABELS,
  PRODUCTS,
  type Category,
  type Product,
  type ProductVariant,
} from "../../src/data/products";
import { HOJE } from "./teste";

// Nestas categorias o card abre o diálogo do produto; nas outras, "Adicionar" põe direto no
// carrinho (mesma regra do ProductCard).
const CATEGORIAS_COM_DIALOGO: readonly Category[] = ["buques", "buques-cetim", "cestas"];

/** Se clicar no card do produto abre o diálogo, em vez de pôr direto no carrinho. */
export const abreDialogo = (produto: Product) => CATEGORIAS_COM_DIALOGO.includes(produto.category);

/** Todos os produtos do site, na ordem do arquivo, com os esgotados. */
export const TODOS: readonly Product[] = PRODUCTS;

/** Só os que podem ser comprados. */
export const DISPONIVEIS: readonly Product[] = PRODUCTS.filter((p) => p.inStock !== false);

function escolher(oQue: string, serve: (produto: Product) => boolean): Product {
  const produto = DISPONIVEIS.find(serve);
  if (!produto) throw new Error(`Não há no catálogo ${oQue} disponível para o teste usar.`);
  return produto;
}

/** Produto que vai direto para o carrinho: sem diálogo, sem adicionais e sem variantes. */
export const produtoSimples = () =>
  escolher("produto simples", (p) => !abreDialogo(p) && !p.variants?.length);

/**
 * Buquê que oferece balão, plaquinha, cartão e chocolates, e aceita balão e plaquinha juntos.
 * Não tem variantes.
 */
export const buqueComAdicionais = () =>
  escolher(
    "buquê com adicionais",
    (p) =>
      (p.category === "buques" || p.category === "buques-cetim") &&
      !p.variants?.length &&
      !p.hideBalao &&
      !p.hidePlaquinha &&
      !p.hideCartao &&
      !p.exclusiveExtras &&
      (p.maxChocolates ?? 0) > 0,
  );

/** Produto com variantes, ou undefined: pode não haver nenhum (aí o teste usa `test.skip`). */
export const produtoComVariantes = (): Product | undefined =>
  DISPONIVEIS.find((p) => abreDialogo(p) && !!p.variants?.length);

export interface CategoriaDeTeste {
  categoria: Category;
  /** Texto do botão no filtro. */
  rotulo: string;
  /** Todos os itens da categoria, com os esgotados: é o que a contagem do filtro mostra. */
  produtos: Product[];
  /** Pelo menos quatro, e todos abrem o diálogo. */
  disponiveis: Product[];
}

/** Categoria com pelo menos quatro itens disponíveis, na ordem do arquivo. */
export function categoriaComVariosItens(): CategoriaDeTeste {
  const daCategoria = (lista: readonly Product[], c: Category) =>
    lista.filter((p) => p.category === c);
  const categoria = CATEGORIAS_COM_DIALOGO.find((c) => daCategoria(DISPONIVEIS, c).length >= 4);
  if (!categoria) throw new Error("Nenhuma categoria tem quatro itens disponíveis.");
  return {
    categoria,
    rotulo: CATEGORY_LABELS[categoria],
    produtos: daCategoria(PRODUCTS, categoria),
    disponiveis: daCategoria(DISPONIVEIS, categoria),
  };
}

/** Nomes dos modelos, na ordem do popup. Use por posição: `MODELOS_DE_PLAQUINHA[0]`. */
export const MODELOS_DE_PLAQUINHA = PLAQUINHAS.map((p) => p.nome);
export const MODELOS_DE_BALAO = BALOES.map((b) => b.nome);

/** Preço do produto em centavos, sem adicionais, na data em que os testes rodam. */
export const precoDe = (produto: Product, variante?: ProductVariant) =>
  basePrice(produto, variante, HOJE);

/** Centavos no formato da tela: 7990 vira "R$ 79,90". */
export const emReais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
