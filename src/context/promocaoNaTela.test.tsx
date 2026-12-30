import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import CartDrawer from "../components/CartDrawer";
import Checkout from "../components/Checkout";
import ExtrasDialog from "../components/ExtrasDialog";
import ProductGrid from "../components/ProductGrid";
import PromoBanner from "../components/PromoBanner";
import { PRODUCTS, Product, activePromo } from "../data/products";
import type { CheckoutForm } from "../hooks/useCheckoutForm";
import { useFilter } from "../hooks/useFilter";
import { track } from "../lib/analytics/metaPixel";
import { CartProvider, useCart } from "./CartContext";
import { HojeProvider } from "./HojeContext";
import { ToastProvider } from "./ToastContext";
import { criarPromocaoDeTeste } from "./promocaoDeTeste";

jest.mock("../lib/analytics/metaPixel"); // automock: track vira jest.fn()

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const nada = () => {};

const { produto, promo, imagemPromo } = criarPromocaoDeTeste();

const [ano, mes, dia] = promo.expiresAt.split("-").map(Number);
const DEPOIS_DA_VIRADA = new Date(ano, mes - 1, dia + 1, 0, 5);

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Dados fictícios (o repo é público). Retirada: o endereço não interessa aqui.
const agenda = { data: "2027-01-20", horario: "15h às 16h30" };
const cliente = { nome: "Cliente Teste", telefone: "00000000000" };
const form: CheckoutForm = {
  tipo: "retirada", setTipo: nada,
  pagamento: "pix", setPagamento: nada,
  ...cliente, setNome: nada, setTelefone: nada,
  complemento: "", setComplemento: nada,
  cidade: "", setCidade: nada,
  rua: "", setRua: nada,
  numero: "", setNumero: nada,
  bairro: "", setBairro: nada,
  recebe: "", setRecebe: nada,
  ...agenda, setData: nada, setHorario: nada,
  telefoneOk: true,
  valido: true,
  build: () => ({
    cliente,
    entrega: { tipo: "retirada", ...agenda },
    pagamento: "pix",
  }),
};

let container: HTMLDivElement;
let root: Root;
let carrinho: ReturnType<typeof useCart>;
let filtro: ReturnType<typeof useFilter>;

function Loja({ aberto }: { aberto: Product | null }) {
  carrinho = useCart();
  filtro = useFilter();
  return (
    <>
      <PromoBanner products={[produto]} />
      <ProductGrid products={filtro.filtered} onOpenExtras={nada} onClearFilters={nada} />
      <CartDrawer onCheckout={nada} />
      <ExtrasDialog product={aberto} onClose={nada} onDismiss={nada} />
      <Checkout form={form} onClose={nada} onSent={nada} />
    </>
  );
}

function montar(aberto: Product | null = null) {
  act(() =>
    root.render(
      <HojeProvider>
        <CartProvider>
          <ToastProvider>
            <Loja aberto={aberto} />
          </ToastProvider>
        </CartProvider>
      </HojeProvider>,
    ),
  );
}

const texto = (seletor: string) => container.querySelector(seletor)?.textContent;
const card = () =>
  Array.from(container.querySelectorAll('[data-testid="product-card"]')).find(
    (c) => c.querySelector(".card__name")?.textContent === produto.name,
  )!;

function mensagemDoWhatsApp(): string {
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  act(() =>
    container
      .querySelector<HTMLButtonElement>('.checkout button[type="submit"]')!
      .click(),
  );
  const url = String(open.mock.calls[open.mock.calls.length - 1][0]);
  return new URL(url).searchParams.get("text")!;
}

function voltarParaAAba() {
  jest.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

// Tudo que mostra ou cobra o preço, conferido contra o MESMO preço unitário.
function conferirPrecoEmTodos(unitario: number, quantidade: number) {
  const total = reais(unitario * quantidade);
  expect(card().querySelector(".card__price")?.textContent).toBe(reais(unitario));
  expect(texto(".cart-item__price")).toBe(reais(unitario));
  expect(texto(".cart-drawer__total-price")).toBe(total);
  expect(texto(".checkout__item > span:last-child")).toBe(total);
  expect(texto(".checkout__summary strong")).toBe(total);
  const mensagem = mensagemDoWhatsApp();
  expect(mensagem).toContain(`- ${quantidade}x ${produto.name} — ${total}`);
  expect(mensagem).toContain(`*Total: ${total}*`);
}

function conferirImagens(imagem: string) {
  expect(card().querySelector("img")?.getAttribute("src")).toBe(imagem);
  expect(
    container.querySelector(".cart-item__img")?.getAttribute("src"),
  ).toBe(imagem);
}

// Ordem da grade: promoção ativa, depois "Popular", depois o resto.
function ordemEsperada(hoje: string): number[] {
  const emPromo = (p: Product) => activePromo(p, hoje) !== null;
  return [
    ...PRODUCTS.filter(emPromo),
    ...PRODUCTS.filter((p) => !emPromo(p) && p.featured),
    ...PRODUCTS.filter((p) => !emPromo(p) && !p.featured),
  ].map((p) => p.id);
}
const ordemNaTela = () => filtro.filtered.map((p) => p.id);

const eventos = (nome: string) =>
  jest.mocked(track).mock.calls.filter(([evento]) => evento === nome);

beforeEach(() => {
  jest.mocked(track).mockClear();
  // 23h30 (hora local) do último dia da promoção, a meia hora da virada.
  jest.useFakeTimers().setSystemTime(new Date(ano, mes - 1, dia, 23, 30));
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear(); // o carrinho de um teste não pode chegar ao seguinte
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.history.replaceState(null, "", "/");
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("no último dia, card, faixa, carrinho, checkout e mensagem trazem o preço promocional", () => {
  montar();
  act(() => carrinho.addItem(produto));

  conferirPrecoEmTodos(promo.price, 1);
  conferirImagens(imagemPromo);
  expect(card().querySelector(".card__badge--promo")).not.toBeNull();
  expect(texto(".promo-banner__price")).toBe(reais(promo.price));
  expect(ordemNaTela()).toEqual(ordemEsperada(promo.expiresAt));
});

test("virou o dia com a aba aberta: mudar a quantidade não separa quem mostra de quem cobra", () => {
  montar();
  act(() => carrinho.addItem(produto));

  jest.setSystemTime(DEPOIS_DA_VIRADA);
  act(() =>
    container
      .querySelector<HTMLButtonElement>('[aria-label="Aumentar quantidade"]')!
      .click(),
  );

  conferirPrecoEmTodos(promo.price, 2);
  conferirImagens(imagemPromo);
  expect(texto(".promo-banner__price")).toBe(reais(promo.price));
});

test("a aba volta ao primeiro plano depois da virada: todos passam juntos ao preço cheio", () => {
  montar(produto);
  act(() => carrinho.addItem(produto));
  expect(texto(".bed__footer")).toContain(reais(promo.price));

  jest.setSystemTime(DEPOIS_DA_VIRADA);
  voltarParaAAba();

  conferirPrecoEmTodos(produto.price, 1);
  conferirImagens(produto.image);
  expect(texto(".bed__footer")).toContain(reais(produto.price));
  expect(texto(".bed__footer")).not.toContain(reais(promo.price));
  expect(container.querySelector(".card__badge--promo")).toBeNull();
  expect(container.querySelector(".promo-banner")).toBeNull();
  const amanha = new Date(Date.UTC(ano, mes - 1, dia + 1)).toISOString().slice(0, 10);
  expect(ordemNaTela()).toEqual(ordemEsperada(amanha));
});

test("AddToCart manda o preço promocional e, vencida a promoção, o cheio", () => {
  montar();
  const semExtras = { balao: null, plaquinha: null, cartao: null, chocolates: {} };
  act(() => carrinho.addItem(produto));
  act(() => carrinho.addBuque(produto, semExtras));
  jest.setSystemTime(DEPOIS_DA_VIRADA);
  voltarParaAAba();
  act(() => carrinho.addItem(produto));
  act(() => carrinho.addBuque(produto, semExtras));

  expect(eventos("AddToCart").map(([, params]) => params?.value)).toEqual([
    promo.price / 100,
    promo.price / 100,
    produto.price / 100,
    produto.price / 100,
  ]);
});

test("ViewContent manda o preço promocional e sai uma vez só, mesmo que a data mude", () => {
  montar(produto);
  act(() => {
    jest.advanceTimersByTime(1000);
  });

  jest.setSystemTime(DEPOIS_DA_VIRADA);
  voltarParaAAba();
  act(() => {
    jest.advanceTimersByTime(1000);
  });

  expect(texto(".bed__footer")).toContain(reais(produto.price)); // a data mudou mesmo
  expect(eventos("ViewContent")).toEqual([
    [
      "ViewContent",
      expect.objectContaining({
        content_ids: [produto.id],
        value: promo.price / 100,
      }),
    ],
  ]);
});
