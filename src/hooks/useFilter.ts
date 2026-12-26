import { useCallback, useEffect, useMemo, useState } from "react";
import { PRODUCTS, Product, activePromo, priceFrom, todayISO } from "../data/products";
import {
  DEFAULT_FILTERS,
  parseFilters,
  parseOpenItem,
  serializeFilters,
} from "./filterParams";
import type { Filters, SortOrder } from "./filterParams";

// Re-export para consumidores existentes (ex.: FilterBar) não mudarem o import.
export type { SortOrder } from "./filterParams";

// Prioridade na vitrine: promoção ativa > "Popular" > resto.
function rank(product: Product, today: string): number {
  if (activePromo(product, today)) return 2;
  if (product.featured) return 1;
  return 0;
}

function sortProducts(
  products: Product[],
  order: SortOrder,
  today: string,
): Product[] {
  const copy = [...products];
  // Ordena pelo preço EFETIVO (promo já aplicada), que é o anunciado no card.
  const preco = (p: Product) => priceFrom(p, today);

  if (order === "price-asc") copy.sort((a, b) => preco(a) - preco(b));
  else if (order === "price-desc") copy.sort((a, b) => preco(b) - preco(a));
  else if (order === "name") copy.sort((a, b) => a.name.localeCompare(b.name));
  // "default" — preserves original order

  // Promoção e "Popular" vêm primeiro, preservando a ordenação acima entre os
  // itens de cada grupo (Array.prototype.sort é estável).
  return copy.sort((a, b) => rank(b, today) - rank(a, today));
}

export function useFilter() {
  // Modelo (a): o estado React é a fonte do render; a URL é semeada na init
  // e sincronizada via replaceState (sem empilhar histórico — ADR-0001).
  const [filters, setFilters] = useState<Filters>(() =>
    parseFilters(window.location.search),
  );
  // Produto aberto no diálogo, espelhado em `?item=` (ADR-0004). Não é filtro,
  // mas mora aqui pra manter um ÚNICO escritor da URL (ADR-0001) — assim a
  // auto-limpeza não apaga o item e o link fica compartilhável.
  const [openItemId, setOpenItemId] = useState<number | null>(() =>
    parseOpenItem(window.location.search),
  );

  // Sincroniza a URL com o estado. serializeFilters é canônica (omite defaults
  // e tokens inválidos), então isto também AUTO-LIMPA uma URL inicial "suja".
  useEffect(() => {
    const qs = serializeFilters(filters, openItemId);
    if (qs !== window.location.search) {
      const url = window.location.pathname + qs + window.location.hash;
      window.history.replaceState(window.history.state, "", url);
    }
  }, [filters, openItemId]);

  const setCategory = useCallback(
    (category: Filters["category"]) => setFilters((f) => ({ ...f, category })),
    [],
  );
  const setSortOrder = useCallback(
    (sortOrder: SortOrder) => setFilters((f) => ({ ...f, sortOrder })),
    [],
  );
  const setSearch = useCallback(
    (search: string) => setFilters((f) => ({ ...f, search })),
    [],
  );
  // Volta busca, categoria e ordenação ao padrão. O produto aberto (openItemId)
  // é outro estado e fica como está.
  const clearFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const filtered = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    // Um único "hoje" por recálculo: todos os produtos são avaliados na mesma data.
    const today = todayISO();

    const result = PRODUCTS.filter((p) => {
      if (filters.category !== "todos" && p.category !== filters.category)
        return false;
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.description.toLowerCase().includes(query)
      )
        return false;
      return true;
    });

    return sortProducts(result, filters.sortOrder, today);
  }, [filters]);

  return {
    // state (vindo do objeto filters)
    category: filters.category,
    setCategory,
    sortOrder: filters.sortOrder,
    setSortOrder,
    search: filters.search,
    setSearch,
    clearFilters,
    // estado do diálogo espelhado na URL (ADR-0004)
    openItemId,
    setOpenItemId,
    // derived
    filtered,
    total: filtered.length,
  };
}
