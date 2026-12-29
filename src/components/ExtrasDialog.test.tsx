import { test, expect } from "@jest/globals";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import { ToastProvider } from "../context/ToastContext";
import type { Product } from "../data/products";
import ExtrasDialog from "./ExtrasDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cesta: Product = {
  id: 9001,
  slug: "cesta-de-teste",
  name: "Cesta de teste",
  description: "",
  price: 10000,
  category: "cestas",
  image: "/images/teste.jpg",
  exclusiveExtras: true, // balão OU plaquinha
};

function abrirDialogo() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <HojeProvider>
        <CartProvider>
          <ToastProvider>
            <ExtrasDialog product={cesta} onClose={() => {}} onDismiss={() => {}} />
          </ToastProvider>
        </CartProvider>
      </HojeProvider>,
    );
  });
  const [balao, plaquinha] = Array.from(container.querySelectorAll("select"));
  const tag = container.querySelector<HTMLInputElement>("input[type=checkbox]")!;
  const escolher = (select: HTMLSelectElement, valor: string) =>
    act(() => {
      select.value = valor;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  return {
    balao,
    plaquinha,
    tag,
    escolher,
    aviso: () => container.querySelector("[role=status]")!.textContent,
    imagemAtiva: () =>
      container
        .querySelector(".plaq-carousel:not(.plaq-carousel--balao) .plaq-carousel__img--active")!
        .getAttribute("src"),
    fechar: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

test("as 5 plaquinhas ilustradas abrem a lista, e escolher uma mostra a imagem dela", () => {
  const d = abrirDialogo();

  expect(Array.from(d.plaquinha.options).slice(1).map((o) => o.value)).toEqual([
    "Bailarina Loira",
    "Bailarina Morena",
    "Formatura Loira",
    "Formatura Morena",
    "Formatura ABC",
  ]);

  d.escolher(d.plaquinha, "Formatura ABC");
  expect(d.plaquinha.value).toBe("Formatura ABC");
  expect(d.imagemAtiva()).toBe("/images/tag-abc.jpeg");

  d.fechar();
});

test("tag personalizada e plaquinha comum se substituem, com aviso", () => {
  const d = abrirDialogo();

  d.escolher(d.plaquinha, "Bailarina Morena");
  expect(d.aviso()).toBe("");

  act(() => d.tag.click());
  expect(d.tag.checked).toBe(true);
  expect(d.plaquinha.value).toBe("");
  expect(d.aviso()).toContain('Plaquinha "Bailarina Morena" removida');

  d.escolher(d.plaquinha, "Formatura Loira");
  expect(d.tag.checked).toBe(false);
  expect(d.plaquinha.value).toBe("Formatura Loira");
  expect(d.aviso()).toContain("Tag personalizada removida");

  d.fechar();
});

test("em cesta exclusiva, balão e tag personalizada não ficam juntos", () => {
  const d = abrirDialogo();

  d.escolher(d.balao, "Te Amo");
  act(() => d.tag.click());
  expect(d.balao.value).toBe("");

  d.escolher(d.balao, "Te Amo");
  expect(d.tag.checked).toBe(false);

  d.fechar();
});
