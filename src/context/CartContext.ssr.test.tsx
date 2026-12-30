/** @jest-environment node */
import { renderToString } from "react-dom/server";
import { test, expect, afterEach, jest } from "@jest/globals";
import CartDrawer from "../components/CartDrawer";
import CartFab from "../components/CartFab";
import { PRODUCTS } from "../data/products";
import { CartProvider } from "./CartContext";
import { HojeProvider } from "./HojeContext";
import { gravarCarrinho, lerCarrinho } from "./carrinho";

// HTML do servidor (SSG): o carrinho sai sempre vazio, e o salvo só entra no
// navegador, depois da montagem (ADR-0009, adendo 2, D).

const global_ = globalThis as { window?: unknown };
afterEach(() => {
  delete global_.window;
});

const renderizar = () =>
  renderToString(
    <HojeProvider>
      <CartProvider>
        <CartFab />
        <CartDrawer onCheckout={() => {}} />
      </CartProvider>
    </HojeProvider>,
  );

test("o HTML do servidor sai com o carrinho vazio, mesmo com algo salvo", () => {
  const semNadaSalvo = renderizar();
  expect(semNadaSalvo).toContain("Seu carrinho está vazio.");
  expect(semNadaSalvo).toContain("Abrir carrinho — 0 itens");

  const product = PRODUCTS.find((p) => p.inStock !== false && !p.variants?.length)!;
  const salvo = gravarCarrinho([{ product, quantity: 2 }]);
  expect(lerCarrinho(salvo, PRODUCTS)).toHaveLength(1);
  const getItem = jest.fn(() => salvo);
  global_.window = { sessionStorage: { getItem } };

  expect(renderizar()).toBe(semNadaSalvo);
  expect(getItem).not.toHaveBeenCalled();
});
