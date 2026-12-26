import { test, expect } from "@jest/globals";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { CartProvider, useCart } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import CartDrawer from "./CartDrawer";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test("carrinho fechado fica escondido do leitor de tela; aberto, não", () => {
  let abrir = () => {};
  function Sonda() {
    abrir = useCart().openCart;
    return null;
  }

  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => {
    root.render(
      <HojeProvider>
        <CartProvider>
          <Sonda />
          <CartDrawer onCheckout={() => {}} />
        </CartProvider>
      </HojeProvider>,
    );
  });
  const drawer = () => container.querySelector("aside")!;

  expect(drawer().getAttribute("aria-hidden")).toBe("true");

  act(() => abrir());
  // O React escreve aria-hidden="false", que para a árvore de acessibilidade é visível.
  expect(drawer().getAttribute("aria-hidden")).not.toBe("true");

  act(() => root.unmount());
});
