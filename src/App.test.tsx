import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach } from "@jest/globals";
import App from "./App";
import { PRODUCTS } from "./data/products";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.history.replaceState(null, "", "/?q=zzz");
  act(() => root.render(<App />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.history.replaceState(null, "", "/");
});

const busca = () =>
  container.querySelector<HTMLInputElement>('input[type="search"]')!;
const contagem = () =>
  container.querySelector<HTMLElement>('[data-testid="filtro-contagem"]')!;
const clicarVerTodos = () =>
  act(() =>
    container.querySelector<HTMLButtonElement>(".grid__empty-btn")!.click(),
  );

test('"Ver todos os presentes" tira o foco da busca e o leva à contagem já atualizada', () => {
  busca().focus();
  let textoAoFocar: string | null = null;
  contagem().addEventListener("focus", () => {
    textoAoFocar = contagem().textContent;
  });

  clicarVerTodos();

  expect(document.activeElement).toBe(contagem());
  expect(textoAoFocar).toBe(`${PRODUCTS.length} itens`);
});

test("com a contagem oculta (celular, filtros recolhidos), a busca perde o foco mesmo assim", () => {
  busca().focus();
  // O jsdom não aplica o display: none do CSS; um focus() sem efeito o simula.
  contagem().focus = () => {};

  clicarVerTodos();

  expect(document.activeElement).toBe(document.body);
});
