import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  PRODUCTS,
  Product,
  ProductVariant,
  BuqueExtras,
  extrasTotal,
  basePrice,
} from "../data/products";
import { pushOverlayOnce, popOverlayOr } from "../overlayHistory";
import { useHoje } from "./HojeContext";
import { track } from "../lib/analytics/metaPixel";
import {
  MAX_LINHAS,
  cabeMaisUmaLinha,
  gravarCarrinho,
  lerCarrinho,
} from "./carrinho";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CartItem {
  product: Product;
  quantity: number;
  variant?: ProductVariant; // only present when the product has variants (ADR-0005)
  extras?: BuqueExtras;   // only present for buquês
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  totalPrice: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  // `addItem` e `addBuque` devolvem se a linha entrou. `false` = o carrinho já tem
  // MAX_LINHAS linhas: nada muda, e quem chamou mostra o AVISO_CARRINHO_CHEIO.
  // For regular products (arranjos, chocolates)
  addItem: (product: Product) => boolean;
  // For buquês — always adds as a new line (each buquê+variante+extras combo is its own entry)
  addBuque: (
    product: Product,
    extras: BuqueExtras,
    variant?: ProductVariant,
  ) => boolean;
  removeItem: (index: number) => void;
  updateQuantity: (index: number, qty: number) => void;
  clearCart: () => void;
}

export const AVISO_CARRINHO_CHEIO = `Seu carrinho já tem ${MAX_LINHAS} itens diferentes. Finalize este pedido ou remova um item para adicionar outro.`;

// ─── Persistência ────────────────────────────────────────────────────────────

// O carrinho dura a sessão da aba (ADR-0002). O formato do texto é de `carrinho.ts`.
const CHAVE = "madiba:carrinho";

// Com o armazenamento bloqueado, o simples acesso a `window.sessionStorage` já
// lança: por isso ele fica dentro do try. O carrinho segue só em memória.
function lerSalvo(): CartItem[] {
  try {
    return lerCarrinho(window.sessionStorage.getItem(CHAVE), PRODUCTS);
  } catch {
    return [];
  }
}

function salvar(itens: readonly CartItem[]) {
  try {
    window.sessionStorage.setItem(CHAVE, gravarCarrinho(itens));
  } catch {
    /* sem persistência: o carrinho continua valendo em memória */
  }
}

// ─── Context ─────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const hoje = useHoje();
  // Começa vazio, igual ao HTML do servidor (ADR-0009, adendo 2, D): o salvo só
  // entra no efeito abaixo.
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  // A lista mais nova, sem esperar o render: é ela que diz se a linha cabe em dois
  // cliques seguidos. `null` = o salvo ainda não foi lido. Quem muda a lista parte
  // de `itensAtuais`, que lê antes, então nada apaga o salvo por engano: só o
  // `clearCart` o descarta, de propósito.
  const itensRef = useRef<CartItem[] | null>(null);
  const itensAtuais = useCallback(() => (itensRef.current ??= lerSalvo()), []);
  // Grava aqui, e não num efeito: montar a página nunca escreve no armazenamento.
  const trocarItens = useCallback((novos: CartItem[]) => {
    itensRef.current = novos;
    setItems(novos);
    salvar(novos);
  }, []);

  useEffect(() => {
    setItems(itensAtuais());
  }, [itensAtuais]);

  const openCart = useCallback(() => {
    pushOverlayOnce();
    setIsOpen(true);
  }, []);
  const closeCart = useCallback(() => {
    popOverlayOr(() => setIsOpen(false)); // → popstate → setIsOpen(false)
  }, []);

  // "Voltar" do celular (popstate) fecha o drawer em vez de sair do site.
  useEffect(() => {
    const onPop = () => setIsOpen(false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const addItem = useCallback((product: Product) => {
    const itens = itensAtuais();
    const idx = itens.findIndex((i) => i.product.id === product.id && !i.extras);
    if (idx !== -1) {
      // Somar a uma linha que já existe vale mesmo com o carrinho cheio.
      trocarItens(
        itens.map((i, n) => n === idx ? { ...i, quantity: i.quantity + 1 } : i),
      );
    } else {
      if (!cabeMaisUmaLinha(itens)) return false;
      trocarItens([...itens, { product, quantity: 1 }]);
    }
    track("AddToCart", {
      content_ids: [product.id],
      content_name: product.name,
      content_type: "product",
      content_category: product.category,
      value: basePrice(product, null, hoje) / 100,
      currency: "BRL",
    });
    pushOverlayOnce();
    setIsOpen(true);
    return true;
  }, [hoje, itensAtuais, trocarItens]);

  const addBuque = useCallback(
    (product: Product, extras: BuqueExtras, variant?: ProductVariant) => {
      const itens = itensAtuais();
      if (!cabeMaisUmaLinha(itens)) return false;
      trocarItens([...itens, { product, quantity: 1, variant, extras }]);
      track("AddToCart", {
        content_ids: [product.id],
        content_name: product.name,
        content_type: "product",
        content_category: product.category,
        value: (basePrice(product, variant, hoje) + extrasTotal(extras, product)) / 100,
        currency: "BRL",
      });
      pushOverlayOnce();
      setIsOpen(true);
      return true;
    },
    [hoje, itensAtuais, trocarItens],
  );

  const removeItem = useCallback((index: number) => {
    trocarItens(itensAtuais().filter((_, i) => i !== index));
  }, [itensAtuais, trocarItens]);

  const updateQuantity = useCallback((index: number, qty: number) => {
    if (qty <= 0) {
      removeItem(index);
    } else {
      trocarItens(
        itensAtuais().map((item, i) => i === index ? { ...item, quantity: qty } : item),
      );
    }
  }, [itensAtuais, removeItem, trocarItens]);

  const clearCart = useCallback(() => trocarItens([]), [trocarItens]);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => {
    const base = basePrice(i.product, i.variant, hoje) * i.quantity;
    const extra = i.extras ? extrasTotal(i.extras, i.product) * i.quantity : 0;
    return sum + base + extra;
  }, 0);

  return (
    <CartContext.Provider value={{
      items, totalCount, totalPrice,
      isOpen, openCart, closeCart,
      addItem, addBuque, removeItem, updateQuantity, clearCart,
    }}>
      {children}
    </CartContext.Provider>
  );
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
