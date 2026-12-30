import { StrictMode, act, useEffect, useRef } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import ExtrasDialog from "../components/ExtrasDialog";
import ProductCard from "../components/ProductCard";
import { BuqueExtras, PRODUCTS, Product } from "../data/products";
import { track } from "../lib/analytics/metaPixel";
import { CartProvider, useCart } from "./CartContext";
import { HojeProvider } from "./HojeContext";
import { ToastProvider } from "./ToastContext";

jest.mock("../lib/analytics/metaPixel"); // automock: track vira jest.fn()

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const nada = () => {};

const AVISO =
  "Seu carrinho já tem 10 itens diferentes. Finalize este pedido ou remova um item para adicionar outro.";

// Produtos fictícios dentro do catálogo, para a leitura do salvo os encontrar sem o
// teste depender do que está à venda. O jest recarrega PRODUCTS em cada arquivo.
const doces: Product[] = Array.from({ length: 11 }, (_, n) => ({
  id: 9001 + n,
  slug: `doce-de-teste-${n + 1}`,
  name: `Doce de teste ${n + 1}`,
  description: "",
  price: 1000 + n,
  category: "doces",
  image: "/images/teste.jpg",
}));
const [doce, outroDoce] = doces;
const decimoPrimeiro = doces[10];
// Oferece todos os adicionais: balão, plaquinha, cartão, chocolates e polaroides.
const buque: Product = {
  id: 9100,
  slug: "buque-de-teste",
  name: "Buquê de teste",
  description: "",
  price: 7000,
  category: "buques",
  image: "/images/teste.jpg",
  variants: [
    { id: "pequeno", label: "Pequeno", price: 7000, maxChocolates: 4 },
    { id: "grande", label: "Grande", price: 9000, maxChocolates: 6 },
  ],
};
PRODUCTS.push(...doces, buque);

const semExtras: BuqueExtras = {
  balao: null,
  plaquinha: null,
  cartao: null,
  chocolates: {},
};

let container: HTMLDivElement;
let root: Root;
let carrinho: ReturnType<typeof useCart>;
let linhasPorRender: number[];
const fechouDialogo = jest.fn();

function Sonda() {
  carrinho = useCart();
  linhasPorRender.push(carrinho.items.length);
  return null;
}

// StrictMode, como o site: os efeitos da montagem rodam duas vezes.
function montar(filhos: React.ReactNode = null) {
  linhasPorRender = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <StrictMode>
        <HojeProvider>
          <CartProvider>
            <ToastProvider>
              <Sonda />
              {filhos}
            </ToastProvider>
          </CartProvider>
        </HojeProvider>
      </StrictMode>,
    ),
  );
}

function desmontar() {
  act(() => root.unmount());
  container.remove();
}

function recarregar(filhos?: React.ReactNode) {
  desmontar();
  montar(filhos);
}

const encher = (linhas: number) =>
  act(() => doces.slice(0, linhas).forEach((d) => carrinho.addItem(d)));

const card = (produto: Product) => (
  <ProductCard product={produto} onOpenExtras={nada} />
);
const dialogo = (
  <ExtrasDialog product={buque} onClose={fechouDialogo} onDismiss={nada} />
);

const clicar = (seletor: string) =>
  act(() => container.querySelector<HTMLElement>(seletor)!.click());
const fecharCarrinho = async () => {
  act(() => carrinho.closeCart());
  // O `history.back()` do fechamento é assíncrono.
  await act(() => new Promise<void>((pronto) => setTimeout(pronto, 50)));
};
const toast = () => container.querySelector(".toast");
const avisoNaTela = () =>
  container.querySelector(".toast--aviso .toast__msg")?.textContent;
const adicoes = () =>
  jest.mocked(track).mock.calls.filter(([evento]) => evento === "AddToCart");

function textoSalvo(): string {
  expect(window.sessionStorage).toHaveLength(1);
  return window.sessionStorage.getItem(window.sessionStorage.key(0)!)!;
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  jest.mocked(track).mockClear();
  fechouDialogo.mockClear();
});

afterEach(() => {
  desmontar();
  jest.restoreAllMocks();
});

test("recarregar traz de volta produto, variante, quantidade e adicionais", () => {
  montar();
  const completo: BuqueExtras = {
    balao: "Te Amo",
    plaquinha: "Gratidão",
    cartao: "branco",
    cartaoMensagem: "Feliz aniversário",
    chocolates: { ferrero: 2, ouro_branco: 1 },
    polaroides: true,
    tagPersonalizada: false,
  };
  const comTag: BuqueExtras = { ...semExtras, tagPersonalizada: true };
  act(() => {
    carrinho.addBuque(buque, completo, buque.variants![1]);
    carrinho.addBuque(buque, comTag, buque.variants![0]);
    carrinho.addItem(doce);
    carrinho.updateQuantity(0, 3);
  });
  const antes = carrinho.items;
  const total = carrinho.totalPrice;

  recarregar();

  expect(carrinho.items).toEqual([
    { product: buque, variant: buque.variants![1], quantity: 3, extras: completo },
    { product: buque, variant: buque.variants![0], quantity: 1, extras: comTag },
    { product: doce, quantity: 1 },
  ]);
  expect(carrinho.items).toEqual(antes);
  expect(carrinho.totalPrice).toBe(total);
  expect(carrinho.isOpen).toBe(false);
  // Igual ao HTML do servidor até o efeito rodar (ADR-0009, adendo 2, D).
  expect(linhasPorRender[0]).toBe(0);
});

test("montar a página não grava nada: o vazio inicial nunca passa por cima do salvo", () => {
  montar();
  encher(2);
  const salvo = textoSalvo();
  desmontar();

  const gravar = jest.spyOn(Storage.prototype, "setItem");
  montar();
  expect(gravar).not.toHaveBeenCalled();
  expect(textoSalvo()).toBe(salvo);

  act(() => carrinho.addItem(doces[2]));
  expect(gravar).toHaveBeenCalledTimes(1);
  expect(carrinho.items.map((i) => i.product)).toEqual(doces.slice(0, 3));
});

test("quem adiciona antes da leitura soma ao salvo, em vez de apagá-lo", () => {
  montar();
  encher(2);
  desmontar();

  // O efeito de um filho roda antes do efeito do provider, que é o que lê.
  function AdicionaAoMontar() {
    const { addItem } = useCart();
    const adicionou = useRef(false);
    useEffect(() => {
      if (adicionou.current) return;
      adicionou.current = true;
      addItem(doces[2]);
    }, [addItem]);
    return null;
  }
  const gravar = jest.spyOn(Storage.prototype, "setItem");
  montar(<AdicionaAoMontar />);

  expect(gravar).toHaveBeenCalled();
  for (const [, texto] of gravar.mock.calls) {
    expect(JSON.parse(texto).linhas.length).toBe(3);
  }
  expect(carrinho.items.map((i) => i.product)).toEqual(doces.slice(0, 3));
});

test.each([
  ["esvaziar", () => carrinho.clearCart()],
  ["remover a última linha", () => carrinho.removeItem(0)],
  ["zerar a quantidade", () => carrinho.updateQuantity(0, 0)],
])("%s e recarregar continua vazio", (_, esvaziar) => {
  montar();
  encher(1);
  recarregar();
  expect(carrinho.items).toHaveLength(1);

  act(esvaziar);
  expect(carrinho.items).toEqual([]);
  recarregar();
  expect(carrinho.items).toEqual([]);
});

test("texto quebrado no armazenamento abre vazio, e o carrinho volta a gravar", () => {
  montar();
  encher(1);
  const chave = window.sessionStorage.key(0)!;
  desmontar();
  window.sessionStorage.setItem(chave, '{"versao":1,"linhas":[{');

  montar();
  expect(carrinho.items).toEqual([]);

  encher(2);
  recarregar();
  expect(carrinho.items).toHaveLength(2);
});

const lancar = () => {
  throw new Error("armazenamento bloqueado");
};
test.each([
  ["ao acessar", () => jest.spyOn(window, "sessionStorage", "get").mockImplementation(lancar)],
  ["ao ler", () => jest.spyOn(Storage.prototype, "getItem").mockImplementation(lancar)],
  ["ao gravar", () => jest.spyOn(Storage.prototype, "setItem").mockImplementation(lancar)],
])("armazenamento que lança %s: o carrinho funciona em memória", (_, bloquear) => {
  const bloqueio = bloquear();
  montar();
  expect(carrinho.items).toEqual([]);

  let entrou = false;
  act(() => {
    entrou = carrinho.addItem(doce);
    carrinho.addBuque(buque, semExtras, buque.variants![0]);
    carrinho.updateQuantity(0, 4);
  });
  expect(entrou).toBe(true);
  expect(bloqueio).toHaveBeenCalled();
  expect(carrinho.items.map((i) => i.quantity)).toEqual([4, 1]);

  act(() => carrinho.clearCart());
  expect(carrinho.items).toEqual([]);
});

test("a 11ª linha pelo card é recusada: com aviso, sem abrir o carrinho e sem evento", async () => {
  montar(card(decimoPrimeiro));
  encher(10);
  await fecharCarrinho();
  jest.mocked(track).mockClear();
  expect(toast()).toBeNull();

  clicar(".card__btn");

  expect(avisoNaTela()).toBe(AVISO);
  expect(carrinho.items.map((i) => i.product)).toEqual(doces.slice(0, 10));
  expect(carrinho.isOpen).toBe(false);
  expect(window.history.state?.overlay).toBeUndefined();
  expect(adicoes()).toEqual([]);

  // Aberta a vaga, o mesmo clique entra.
  act(() => carrinho.removeItem(0));
  clicar(".card__btn");
  expect(carrinho.items[9].product).toBe(decimoPrimeiro);
  expect(adicoes()).toHaveLength(1);
});

test("a 11ª linha pelo diálogo é recusada, e ele continua aberto com o que foi montado", async () => {
  montar(dialogo);
  encher(10);
  await fecharCarrinho();
  jest.mocked(track).mockClear();
  const tag = () =>
    Array.from(container.querySelectorAll("label"))
      .find((l) => l.textContent!.includes("Quero tag personalizada"))!
      .querySelector("input")!;
  act(() => tag().click());

  clicar(".bed__add-btn");

  expect(avisoNaTela()).toBe(AVISO);
  expect(fechouDialogo).not.toHaveBeenCalled();
  expect(tag().checked).toBe(true);
  expect(carrinho.items).toHaveLength(10);
  expect(carrinho.isOpen).toBe(false);
  expect(window.history.state?.overlay).toBeUndefined();
  expect(adicoes()).toEqual([]);

  act(() => carrinho.removeItem(0));
  clicar(".bed__add-btn");
  expect(fechouDialogo).toHaveBeenCalledTimes(1);
  expect(carrinho.items[9].extras?.tagPersonalizada).toBe(true);
  expect(adicoes()).toHaveLength(1);
});

test("com o carrinho cheio, somar a uma linha que já existe entra e dispara o evento", async () => {
  montar(card(doce));
  encher(10);
  await fecharCarrinho();
  jest.mocked(track).mockClear();

  clicar(".card__btn");

  expect(carrinho.items).toHaveLength(10);
  expect(carrinho.items[0]).toEqual({ product: doce, quantity: 2 });
  expect(carrinho.isOpen).toBe(true);
  expect(toast()).toBeNull();
  expect(adicoes().map(([, params]) => params?.content_ids)).toEqual([[doce.id]]);

  recarregar();
  expect(carrinho.items).toHaveLength(10);
  expect(carrinho.items[0].quantity).toBe(2);
});

test("dois cliques antes de o React renderizar: o retorno conta a linha que acabou de entrar", () => {
  montar();
  encher(9);
  const { addItem, addBuque } = carrinho;
  const entrou: boolean[] = [];
  act(() => {
    entrou.push(addBuque(buque, semExtras, buque.variants![0])); // a 10ª
    entrou.push(addBuque(buque, semExtras, buque.variants![0]));
    entrou.push(addItem(decimoPrimeiro));
    entrou.push(addItem(outroDoce)); // já está no carrinho
  });

  expect(entrou).toEqual([true, false, false, true]);
  expect(carrinho.items).toHaveLength(10);
  expect(carrinho.items[1]).toEqual({ product: outroDoce, quantity: 2 });
  expect(adicoes()).toHaveLength(9 + 2);
});

test("a troca entre plaquinha e tag personalizada sai no toast do tipo aviso", () => {
  montar(dialogo);
  const ficha = (nome: string) =>
    Array.from(container.querySelectorAll<HTMLButtonElement>(".seletor__ficha")).find(
      (f) => f.querySelector(".seletor__nome")!.textContent === nome,
    )!;
  const escolherPlaquinha = (nome: string) => {
    clicar(".botao-adicional:not(.botao-adicional--balao)");
    act(() => ficha(nome).click());
  };
  const marcarTag = () =>
    act(() =>
      Array.from(container.querySelectorAll("label"))
        .find((l) => l.textContent!.includes("Quero tag personalizada"))!
        .querySelector("input")!
        .click(),
    );

  escolherPlaquinha("Gratidão");
  expect(toast()).toBeNull();
  marcarTag();
  expect(avisoNaTela()).toBe('Plaquinha "Gratidão" removida: só uma plaquinha por item.');
  escolherPlaquinha("Gratidão");
  expect(avisoNaTela()).toBe("Tag personalizada removida: só uma plaquinha por item.");
});
