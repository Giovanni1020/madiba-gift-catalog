import { test, expect } from "@jest/globals";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import ProductCard from "./ProductCard";
import FilterBar from "./FilterBar";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import { ToastProvider } from "../context/ToastContext";
import type { Product } from "../data/products";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const produto: Product = {
  id: 2,
  name: "Box for Lovers",
  slug: "box-for-lovers",
  description: "",
  price: 18990,
  category: "cestas",
  image: "",
};

function renderizar(elemento: React.ReactElement) {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => root.render(elemento));
  return { container, desmontar: () => act(() => root.unmount()) };
}

test("cada card, disponível ou esgotado, tem a âncora product-card", () => {
  const nada = () => {};
  const { container, desmontar } = renderizar(
    <HojeProvider>
      <CartProvider>
        <ToastProvider>
          <ProductCard product={produto} onOpenExtras={nada} />
          <ProductCard product={{ ...produto, id: 3, inStock: false }} onOpenExtras={nada} />
        </ToastProvider>
      </CartProvider>
    </HojeProvider>,
  );

  const ancoras = container.querySelectorAll('[data-testid="product-card"]');
  expect(ancoras.length).toBe(2);
  ancoras.forEach((ancora) => expect(ancora.tagName).toBe("ARTICLE"));
  desmontar();
});

test("a contagem fica dentro da âncora filtro-contagem", () => {
  const nada = () => {};
  const { container, desmontar } = renderizar(
    <FilterBar
      category="todos"
      setCategory={nada}
      sortOrder="default"
      setSortOrder={nada}
      search=""
      setSearch={nada}
      total={3}
    />,
  );

  const ancoras = container.querySelectorAll('[data-testid="filtro-contagem"]');
  expect(ancoras.length).toBe(1);
  expect(ancoras[0].textContent).toBe("3 itens");
  desmontar();
});
