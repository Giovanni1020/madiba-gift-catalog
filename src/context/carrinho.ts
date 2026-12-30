// Regras puras do carrinho: limite de linhas, gravar em texto e ler de volta
// (ADR-0002). Sem React e sem acesso a storage: quem lê e grava é quem chama.
//
// O texto guarda só ids, quantidade e adicionais. Nome e preço ficam de fora,
// para o preço ser sempre o do site atual.

import { BALOES, PLAQUINHAS } from "../data/adicionais";
import {
  BuqueExtras,
  CHOCOLATE_OPTIONS,
  Product,
  polaroidesMax,
  ProductVariant,
} from "../data/products";
import type { CartItem } from "./CartContext";

export const MAX_LINHAS = 10;

export function cabeMaisUmaLinha(itens: readonly CartItem[]): boolean {
  return itens.length < MAX_LINHAS;
}

// Suba a versão quando o formato mudar: texto de outra versão é descartado.
const VERSAO = 1;

interface LinhaGravada {
  produtoId: number;
  varianteId?: string;
  quantidade: number;
  extras?: BuqueExtras;
}

export function gravarCarrinho(itens: readonly CartItem[]): string {
  const linhas: LinhaGravada[] = itens.map(
    ({ product, variant, quantity, extras }) => ({
      produtoId: product.id,
      varianteId: variant?.id,
      quantidade: quantity,
      extras,
    }),
  );
  return JSON.stringify({ versao: VERSAO, linhas });
}

type Objeto = Record<string, unknown>;

const ehObjeto = (valor: unknown): valor is Objeto =>
  typeof valor === "object" && valor !== null && !Array.isArray(valor);

const ehInteiroPositivo = (valor: unknown): valor is number =>
  typeof valor === "number" && Number.isInteger(valor) && valor > 0;

const ehSimOuNao = (valor: unknown) =>
  valor === undefined || typeof valor === "boolean";

const ehNomeDe = (lista: readonly { nome: string }[], valor: unknown) =>
  valor === null || lista.some((item) => item.nome === valor);

// Um validador por campo de `BuqueExtras`. O tipo obriga a lista a ser completa:
// campo novo sem validador não compila.
const VALIDADORES: Record<keyof BuqueExtras, (valor: unknown) => boolean> = {
  balao: (v) => ehNomeDe(BALOES, v),
  plaquinha: (v) => ehNomeDe(PLAQUINHAS, v),
  cartao: (v) => v === null || v === "branco" || v === "pre_escrito",
  cartaoMensagem: (v) => v === undefined || typeof v === "string",
  chocolates: (v) =>
    ehObjeto(v) &&
    Object.entries(v).every(
      ([id, quantidade]) =>
        ehInteiroPositivo(quantidade) &&
        CHOCOLATE_OPTIONS.some((c) => c.id === id && !c.unavailable),
    ),
  polaroides: ehSimOuNao,
  tagPersonalizada: ehSimOuNao,
};

function ehExtrasValido(valor: unknown): valor is BuqueExtras {
  if (!ehObjeto(valor)) return false;
  const campos = Object.keys(VALIDADORES) as (keyof BuqueExtras)[];
  return (
    // Campo que o site não conhece é um adicional que deixou de existir.
    Object.keys(valor).every((campo) => (campos as string[]).includes(campo)) &&
    campos.every((campo) => VALIDADORES[campo](valor[campo]))
  );
}

// Os adicionais já validados ainda cabem NESTE produto? Espelha o que o
// `ExtrasDialog` deixa montar.
function produtoOferece(
  product: Product,
  variant: ProductVariant | undefined,
  extras: BuqueExtras,
): boolean {
  const balao = extras.balao !== null;
  const plaquinha = extras.plaquinha !== null;
  const tag = !!extras.tagPersonalizada; // conta como plaquinha
  const chocolates = Object.values(extras.chocolates).reduce(
    (soma, quantidade) => soma + (quantidade ?? 0),
    0,
  );
  const maxChocolates = variant?.maxChocolates ?? product.maxChocolates ?? 0;
  return !(
    (balao && product.hideBalao) ||
    ((plaquinha || tag) && product.hidePlaquinha) ||
    (extras.cartao !== null && product.hideCartao) ||
    (extras.polaroides && polaroidesMax(product) === 0) ||
    chocolates > maxChocolates ||
    (plaquinha && tag) ||
    (product.exclusiveExtras && balao && (plaquinha || tag))
  );
}

// Devolve null quando a linha não pode ser remontada exatamente como foi gravada.
function lerLinha(
  linha: unknown,
  produtos: readonly Product[],
): CartItem | null {
  if (!ehObjeto(linha)) return null;
  const { produtoId, varianteId, quantidade, extras } = linha;

  const product = produtos.find((p) => p.id === produtoId);
  if (!product || product.inStock === false) return null;
  if (!ehInteiroPositivo(quantidade)) return null;

  // Produto com variantes exige uma delas; sem variantes, não aceita nenhuma.
  let variant: ProductVariant | undefined;
  if (varianteId !== undefined || product.variants?.length) {
    variant = product.variants?.find((v) => v.id === varianteId);
    if (!variant) return null;
  }

  // `variant` e `extras` só entram quando existem: o contexto soma um produto
  // repetido na linha que não tem `extras`.
  const item: CartItem = { product, quantity: quantidade };
  if (variant) item.variant = variant;
  if (extras !== undefined) {
    if (!ehExtrasValido(extras)) return null;
    if (!produtoOferece(product, variant, extras)) return null;
    item.extras = extras;
  }
  return item;
}

// Nunca lança: texto ausente, quebrado ou de outra versão vira carrinho vazio.
export function lerCarrinho(
  texto: string | null | undefined,
  produtos: readonly Product[],
): CartItem[] {
  if (!texto) return [];
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return [];
  }
  if (!ehObjeto(dados) || dados.versao !== VERSAO) return [];
  if (!Array.isArray(dados.linhas)) return [];

  return dados.linhas
    .map((linha: unknown) => lerLinha(linha, produtos))
    .filter((item): item is CartItem => item !== null)
    .slice(0, MAX_LINHAS);
}
