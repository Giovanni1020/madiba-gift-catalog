import { test, expect } from "@jest/globals";
import { BALOES, PLAQUINHAS } from "../data/adicionais";
import {
  BuqueExtras,
  CHOCOLATE_OPTIONS,
  PRODUCTS,
  Product,
  polaroidesMax,
} from "../data/products";
import type { CartItem } from "./CartContext";
import {
  MAX_LINHAS,
  cabeMaisUmaLinha,
  gravarCarrinho,
  lerCarrinho,
} from "./carrinho";

const base: Product = {
  id: 1,
  name: "Cesta de teste",
  slug: "cesta-de-teste",
  description: "",
  price: 5000,
  category: "cestas",
  image: "/images/teste.jpeg",
  maxChocolates: 3,
};
const comVariantes: Product = {
  ...base,
  id: 2,
  category: "buques",
  variants: [
    { id: "pequeno", label: "Pequeno", price: 7000 },
    { id: "grande", label: "Grande", price: 9000 },
  ],
};
const produtos = [base, comVariantes];

// `Required` faz o compilador cobrar aqui todo campo novo de `BuqueExtras`.
const comPlaquinha: Required<BuqueExtras> = {
  balao: "Te Amo",
  plaquinha: "Gratidão",
  cartao: "branco",
  cartaoMensagem: "Feliz aniversário",
  chocolates: { ferrero: 2, ouro_branco: 1 },
  polaroides: true,
  tagPersonalizada: false,
};
const comTag: Required<BuqueExtras> = {
  balao: null,
  plaquinha: null,
  cartao: "pre_escrito",
  cartaoMensagem: "",
  chocolates: {},
  polaroides: false,
  tagPersonalizada: true,
};

const semExtras: BuqueExtras = {
  balao: null,
  plaquinha: null,
  cartao: null,
  chocolates: {},
};

const texto = (linhas: unknown, versao: unknown = 1) =>
  JSON.stringify({ versao, linhas });
const linha = (mudancas: object = {}) => ({
  produtoId: 1,
  quantidade: 1,
  ...mudancas,
});
const lerUma = (mudancas: object) =>
  lerCarrinho(texto([linha(mudancas)]), produtos);

test("cabe mais uma linha só abaixo do limite", () => {
  const itens = (n: number): CartItem[] =>
    Array.from({ length: n }, () => ({ product: base, quantity: 1 }));
  expect(MAX_LINHAS).toBe(10);
  expect(cabeMaisUmaLinha([])).toBe(true);
  expect(cabeMaisUmaLinha(itens(9))).toBe(true);
  expect(cabeMaisUmaLinha(itens(10))).toBe(false);
});

test("ida e volta preserva variante, quantidade e todos os adicionais", () => {
  const itens: CartItem[] = [
    {
      product: comVariantes,
      variant: comVariantes.variants![1],
      quantity: 3,
      extras: comPlaquinha,
    },
    {
      product: comVariantes,
      variant: comVariantes.variants![0],
      quantity: 1,
      extras: comTag,
    },
    { product: base, quantity: 2 },
  ];
  expect(lerCarrinho(gravarCarrinho(itens), produtos)).toStrictEqual(itens);
});

test("o texto não guarda nome nem preço, e o produto lido é o atual", () => {
  const gravado = gravarCarrinho([{ product: base, quantity: 1 }]);
  expect(gravado).not.toContain(base.name);
  expect(gravado).not.toContain("5000");
  const atual = { ...base, price: 6000 };
  expect(lerCarrinho(gravado, [atual])[0].product).toBe(atual);
});

test("texto ausente, quebrado, de outra versão ou de forma errada dá carrinho vazio", () => {
  const ruins = [
    null,
    undefined,
    "",
    "{quebrado",
    "null",
    "42",
    '"texto"',
    "[]",
    "{}",
    texto([linha()], 2),
    texto([linha()], "1"),
    texto(null),
    texto({ 0: linha() }),
    texto([null, 7, "x", [], {}]),
  ];
  for (const ruim of ruins) {
    expect(lerCarrinho(ruim, produtos)).toEqual([]);
  }
});

test("derruba a linha de produto ou variante que não existe, ou esgotado", () => {
  expect(lerUma({ produtoId: 99 })).toEqual([]);
  expect(lerUma({ produtoId: "1" })).toEqual([]);
  expect(lerUma({ varianteId: "pequeno" })).toEqual([]);
  expect(lerUma({ produtoId: 2 })).toEqual([]);
  expect(lerUma({ produtoId: 2, varianteId: "enorme" })).toEqual([]);
  expect(lerCarrinho(texto([linha()]), [{ ...base, inStock: false }])).toEqual(
    [],
  );
});

test("derruba a linha com quantidade que não é inteiro positivo", () => {
  for (const quantidade of [0, -1, 1.5, "2", null, undefined]) {
    expect(lerUma({ quantidade })).toEqual([]);
  }
});

test("derruba a linha inteira quando um adicional é inválido", () => {
  const ruins: unknown[] = [
    null,
    7,
    "x",
    [],
    {},
    { ...semExtras, balao: "Balão que saiu" },
    { ...semExtras, plaquinha: "Plaquinha que saiu" },
    { ...semExtras, plaquinha: 3 },
    { ...semExtras, cartao: "dourado" },
    { ...semExtras, cartaoMensagem: 10 },
    { ...semExtras, chocolates: null },
    { ...semExtras, chocolates: [] },
    { ...semExtras, chocolates: { trufa: 1 } },
    { ...semExtras, chocolates: { ferrero: "2" } },
    { ...semExtras, chocolates: { ferrero: -1 } },
    { ...semExtras, polaroides: "sim" },
    { ...semExtras, tagPersonalizada: 1 },
    { ...semExtras, pelucia: true },
  ];
  for (const extras of ruins) {
    expect(lerUma({ extras })).toEqual([]);
  }
  expect(lerUma({ extras: semExtras })).toHaveLength(1);
});

test("derruba a linha com chocolate esgotado", () => {
  const ferrero = CHOCOLATE_OPTIONS.find((c) => c.id === "ferrero")!;
  const antes = ferrero.unavailable;
  ferrero.unavailable = true;
  try {
    expect(
      lerUma({ extras: { ...semExtras, chocolates: { ferrero: 1 } } }),
    ).toEqual([]);
  } finally {
    ferrero.unavailable = antes;
  }
});

test("mantém as linhas boas e fica com as 10 primeiras", () => {
  const linhas = [
    linha({ produtoId: 99 }),
    ...Array.from({ length: 12 }, (_, i) => linha({ quantidade: i + 1 })),
  ];
  const lidas = lerCarrinho(texto(linhas), produtos);
  expect(lidas.map((i) => i.quantity)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

// Lê uma linha de um produto montado só para o caso.
const lerCom = (
  mudancas: Partial<Product>,
  extras: Partial<BuqueExtras>,
  varianteId?: string,
) =>
  lerCarrinho(
    texto([linha({ varianteId, extras: { ...semExtras, ...extras } })]),
    [{ ...base, ...mudancas }],
  );
const balao = BALOES[0].nome;
const plaquinha = PLAQUINHAS[0].nome;

test("balão cai em produto com hideBalao", () => {
  expect(lerCom({ hideBalao: true }, { balao })).toEqual([]);
  expect(lerCom({ hideBalao: false }, { balao })).toHaveLength(1);
});

test("plaquinha e tag personalizada caem em produto com hidePlaquinha", () => {
  for (const extras of [{ plaquinha }, { tagPersonalizada: true }]) {
    expect(lerCom({ hidePlaquinha: true }, extras)).toEqual([]);
    expect(lerCom({ hideBalao: true }, extras)).toHaveLength(1);
  }
});

test("cartão cai em produto com hideCartao; mensagem sobrando sem cartão fica", () => {
  expect(lerCom({ hideCartao: true }, { cartao: "branco" })).toEqual([]);
  expect(lerCom({ hideCartao: true }, { cartao: "pre_escrito" })).toEqual([]);
  expect(lerCom({}, { cartao: "branco" })).toHaveLength(1);
  expect(
    lerCom({ hideCartao: true }, { cartao: null, cartaoMensagem: "Oi" }),
  ).toHaveLength(1);
});

test("polaroides caem em produto que não as oferece", () => {
  const polaroides = true;
  expect(
    lerCom({ category: "buques", polaroidesMax: 0 }, { polaroides }),
  ).toEqual([]);
  expect(lerCom({ category: "cestas" }, { polaroides })).toEqual([]);
  expect(lerCom({ category: "buques" }, { polaroides })).toHaveLength(1);
  expect(lerCom({ polaroidesMax: 3 }, { polaroides })).toHaveLength(1);
});

test("chocolates acima do limite da variante, ou do produto, derrubam a linha", () => {
  const chocolates = (n: number) => ({
    chocolates: { ferrero: 1, ouro_branco: n - 1 },
  });
  expect(lerCom({ maxChocolates: 2 }, chocolates(3))).toEqual([]);
  expect(lerCom({ maxChocolates: 3 }, chocolates(3))).toHaveLength(1);
  expect(lerCom({ maxChocolates: undefined }, chocolates(2))).toEqual([]);

  const variants = [
    { id: "p", label: "P", price: 1, maxChocolates: 2 },
    { id: "g", label: "G", price: 2, maxChocolates: 5 },
    { id: "padrao", label: "Padrão", price: 3 },
  ];
  const produto = { maxChocolates: 3, variants };
  expect(lerCom(produto, chocolates(3), "p")).toEqual([]);
  expect(lerCom(produto, chocolates(5), "g")).toHaveLength(1);
  expect(lerCom(produto, chocolates(4), "padrao")).toEqual([]);
  expect(lerCom(produto, chocolates(3), "padrao")).toHaveLength(1);
});

test("plaquinha e tag personalizada juntas derrubam a linha", () => {
  expect(lerCom({}, { plaquinha, tagPersonalizada: true })).toEqual([]);
  expect(lerCom({}, { plaquinha, tagPersonalizada: false })).toHaveLength(1);
});

test("com exclusiveExtras, balão não vai junto com plaquinha nem tag", () => {
  const exclusivo = { exclusiveExtras: true };
  for (const extras of [{ plaquinha }, { tagPersonalizada: true }]) {
    expect(lerCom(exclusivo, { balao, ...extras })).toEqual([]);
    expect(lerCom(exclusivo, extras)).toHaveLength(1);
    expect(lerCom({}, { balao, ...extras })).toHaveLength(1);
  }
  expect(lerCom(exclusivo, { balao })).toHaveLength(1);
});

test("adicionais em branco voltam mesmo em produto que não oferece nada", () => {
  const nada: Partial<Product> = {
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    maxChocolates: undefined,
    exclusiveExtras: true,
  };
  expect(lerCom(nada, {})).toHaveLength(1);
  expect(
    lerCom(nada, { polaroides: false, tagPersonalizada: false }),
  ).toHaveLength(1);
});

test("todo produto disponível volta igual com tudo o que oferece", () => {
  const chocolate = CHOCOLATE_OPTIONS.find((c) => !c.unavailable)!.id;
  const itens: CartItem[] = PRODUCTS.filter((p) => p.inStock !== false).flatMap(
    (product) =>
      (product.variants?.length ? product.variants : [undefined]).flatMap(
        (variant) => {
          const max = variant?.maxChocolates ?? product.maxChocolates ?? 0;
          const tudo: BuqueExtras = {
            balao: product.hideBalao ? null : balao,
            plaquinha: null,
            cartao: product.hideCartao ? null : "branco",
            cartaoMensagem: "Oi",
            chocolates: max > 0 ? { [chocolate]: max } : {},
            polaroides: polaroidesMax(product) > 0,
            tagPersonalizada: false,
          };
          // Plaquinha e tag se excluem; nas cestas, cada uma também tira o balão.
          const combinacoes = [tudo];
          if (!product.hidePlaquinha) {
            const resto = product.exclusiveExtras
              ? { ...tudo, balao: null }
              : tudo;
            combinacoes.push(
              { ...resto, plaquinha },
              { ...resto, tagPersonalizada: true },
            );
          }
          return combinacoes.map((extras) => ({
            product,
            ...(variant && { variant }),
            quantity: 1,
            extras,
          }));
        },
      ),
  );
  expect(itens.length).toBeGreaterThan(0);
  // Um por vez: o carrinho lido tem limite de linhas.
  for (const item of itens) {
    expect(lerCarrinho(gravarCarrinho([item]), PRODUCTS)).toStrictEqual([item]);
  }
});
