import type { Product } from "../data/products";

export interface ItemNavigation {
  prev: Product | null;
  next: Product | null;
  index: number; // posição entre os disponíveis; -1 = item esgotado ou fora da lista
  total: number; // quantos disponíveis há na lista
}

const disponivel = (p: Product) => p.inStock !== false;

/**
 * Vizinhos do item aberto no diálogo (ADR-0004), pulando os esgotados.
 *
 * Um item esgotado ainda pode ser aberto por link (`?item=`): nesse caso os
 * vizinhos são os disponíveis mais próximos da posição dele na lista, para o
 * cliente ter para onde ir. Nas pontas o vizinho é null (sem loop).
 */
export function itemNavigation(
  visible: Product[],
  currentId: number | null,
): ItemNavigation {
  const disponiveis = visible.filter(disponivel);
  const total = disponiveis.length;
  const pos = visible.findIndex((p) => p.id === currentId);
  if (pos < 0) return { prev: null, next: null, index: -1, total };

  const antes = visible.slice(0, pos).filter(disponivel);
  const depois = visible.slice(pos + 1).filter(disponivel);
  return {
    prev: antes[antes.length - 1] ?? null,
    next: depois[0] ?? null,
    index: disponivel(visible[pos]) ? antes.length : -1,
    total,
  };
}
