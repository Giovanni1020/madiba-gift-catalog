import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach } from "@jest/globals";
import FilterBar from "../components/FilterBar";
import { HojeProvider } from "../context/HojeContext";
import { PRODUCTS } from "../data/products";
import { useFilter } from "./useFilter";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let filtro: ReturnType<typeof useFilter>;

// Expõe o retorno do hook e liga a FilterBar real a ele, para provar também o
// que aparece no campo de busca.
function Sonda() {
  filtro = useFilter();
  return (
    <FilterBar
      category={filtro.category}
      setCategory={filtro.setCategory}
      sortOrder={filtro.sortOrder}
      setSortOrder={filtro.setSortOrder}
      search={filtro.search}
      setSearch={filtro.setSearch}
      total={filtro.total}
    />
  );
}

function montarEm(query: string) {
  window.history.replaceState(null, "", `/${query}`);
  act(() =>
    root.render(
      <HojeProvider>
        <Sonda />
      </HojeProvider>,
    ),
  );
}

const campoDeBusca = () =>
  container.querySelector<HTMLInputElement>('input[type="search"]');

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.history.replaceState(null, "", "/");
});

test("clearFilters limpa busca, categoria e ordenação, na tela e na URL", () => {
  montarEm("?categoria=cestas&ordem=menor-preco&q=zzz");
  expect(filtro.category).toBe("cestas");
  expect(filtro.sortOrder).toBe("price-asc");
  expect(campoDeBusca()?.value).toBe("zzz");
  expect(filtro.total).toBe(0);

  act(() => filtro.clearFilters());

  expect(filtro.category).toBe("todos");
  expect(filtro.sortOrder).toBe("default");
  expect(filtro.search).toBe("");
  expect(campoDeBusca()?.value).toBe("");
  expect(filtro.total).toBe(PRODUCTS.length);
  expect(window.location.search).toBe("");
});

test("clearFilters mantém o produto aberto, no estado e na URL", () => {
  montarEm("?categoria=cestas&ordem=nome&q=amor&item=4");

  act(() => filtro.clearFilters());

  expect(filtro.openItemId).toBe(4);
  expect(window.location.search).toBe("?item=4");
});

test("link antigo com ?preco= não filtra nada e é limpo da URL na montagem", () => {
  montarEm("?preco=alto");

  expect(filtro.total).toBe(PRODUCTS.length);
  expect(window.location.search).toBe("");
});
