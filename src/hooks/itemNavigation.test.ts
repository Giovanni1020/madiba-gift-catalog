import { test, expect } from "@jest/globals";
import type { Product } from "../data/products";
import { itemNavigation } from "./itemNavigation";

const item = (id: number, inStock?: boolean): Product => ({
  id,
  name: `Item ${id}`,
  slug: `item-${id}`,
  description: "",
  price: 1000,
  category: "buques",
  image: "/images/x.jpeg",
  inStock,
});

// 1 e 5 esgotados nas pontas; 3 esgotado no meio.
const lista = [item(1, false), item(2), item(3, false), item(4, true), item(5, false)];
const resumo = (id: number | null, l = lista) => {
  const { prev, next, index, total } = itemNavigation(l, id);
  return [prev?.id ?? null, next?.id ?? null, index, total];
};

test("pula o esgotado nos dois sentidos", () => {
  expect(resumo(2)).toEqual([null, 4, 0, 2]);
  expect(resumo(4)).toEqual([2, null, 1, 2]);
});

test("esgotado aberto por link: vizinhos disponíveis, sem posição", () => {
  expect(resumo(3)).toEqual([2, 4, -1, 2]);
  expect(resumo(1)).toEqual([null, 2, -1, 2]);
});

test("fora da lista ou nada aberto -> sem navegação", () => {
  expect(resumo(99)).toEqual([null, null, -1, 2]);
  expect(resumo(null)).toEqual([null, null, -1, 2]);
});

test("todos esgotados -> sem vizinhos", () => {
  expect(resumo(1, [item(1, false), item(2, false)])).toEqual([null, null, -1, 0]);
});
