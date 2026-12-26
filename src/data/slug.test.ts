import { test, expect } from "@jest/globals";
import { PRODUCTS } from "./products";

// As listas comparadas com [] fazem a falha mostrar o slug culpado.
const slugs = PRODUCTS.map((p) => p.slug);

test("nenhum slug se repete", () => {
  const repetidos = slugs.filter((slug, i) => slugs.indexOf(slug) !== i);
  expect(repetidos).toEqual([]);
});

test("todo slug só tem minúsculas sem acento, números e hífen simples", () => {
  const invalidos = slugs.filter((slug) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug));
  expect(invalidos).toEqual([]);
});
