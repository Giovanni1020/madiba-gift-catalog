import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import ProductGrid from "./ProductGrid";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import { ToastProvider } from "../context/ToastContext";
import type { Product } from "../data/products";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const nada = () => {};

const produto: Product = {
  id: 2,
  name: "Box for Lovers",
  slug: "box-for-lovers",
  description: "",
  price: 18990,
  category: "cestas",
  image: "",
};

let container: HTMLDivElement;
let root: Root;

function montar(products: Product[], onClearFilters: () => void) {
  act(() => {
    root.render(
      <HojeProvider>
        <CartProvider>
          <ToastProvider>
            <ProductGrid
              products={products}
              onOpenExtras={nada}
              onClearFilters={onClearFilters}
            />
          </ToastProvider>
        </CartProvider>
      </HojeProvider>,
    );
  });
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test("sem resultado: mostra o título, a dica e o botão que limpa os filtros", () => {
  const limpar = jest.fn();
  montar([], limpar);

  const textos = Array.from(container.querySelectorAll(".grid__empty p")).map(
    (p) => p.textContent,
  );
  expect(textos).toEqual([
    "Nenhum presente encontrado para esses filtros.",
    "Tente outra busca ou mude a categoria.",
  ]);

  const botao = container.querySelector<HTMLButtonElement>(".grid__empty button");
  expect(botao?.textContent).toBe("Ver todos os presentes");
  expect(botao?.type).toBe("button");
  expect(limpar).not.toHaveBeenCalled();

  act(() => botao?.click());
  expect(limpar).toHaveBeenCalledTimes(1);
});

test("com resultado: mostra o card e nenhum estado vazio", () => {
  montar([produto], nada);

  expect(container.querySelectorAll('[data-testid="product-card"]').length).toBe(1);
  expect(container.querySelector(".grid__empty")).toBeNull();
});

test("as fotos da grade recebem o loading antes do src, para o lazy valer no Safari", () => {
  // Com um buquê na lista, a grade traz também os dois cards de contato.
  montar([{ ...produto, category: "buques", image: "/images/teste.jpg" }], nada);

  const fotos = Array.from(container.querySelectorAll("img"));
  expect(fotos).toHaveLength(3);
  for (const foto of fotos) {
    const atributos = foto.getAttributeNames();
    expect(atributos).toContain("loading");
    expect(atributos.indexOf("loading")).toBeLessThan(atributos.indexOf("src"));
  }
});
