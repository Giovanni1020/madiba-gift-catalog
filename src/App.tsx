import React, { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CartProvider } from "./context/CartContext";
import { HojeProvider } from "./context/HojeContext";
import { ToastProvider } from "./context/ToastContext";
import { PRODUCTS, Product } from "./data/products";
import Header from "./components/Header";
import FilterBar from "./components/FilterBar";
import ProductGrid from "./components/ProductGrid";
import PromoBanner from "./components/PromoBanner";
import CartDrawer from "./components/CartDrawer";
import CartFab from "./components/CartFab";
import SocialFab from "./components/SocialFab";
import ExtrasDialog from "./components/ExtrasDialog";
import Checkout from "./components/Checkout";
import ConsentBanner from "./components/ConsentBanner";
import MediaPreloader from "./components/MediaPreloader";
import { useFilter } from "./hooks/useFilter";
import { itemNavigation } from "./hooks/itemNavigation";
import { useCheckoutForm } from "./hooks/useCheckoutForm";
import { pushOverlayOnce, popOverlayOr } from "./overlayHistory";
import "./App.css";

function CatalogPage() {
  const filter = useFilter();
  const { openItemId, setOpenItemId, clearFilters } = filter;
  // Produto aberto vem do estado espelhado na URL (ADR-0004): fonte única, sem
  // clobber com os filtros (o useFilter é o único escritor da URL — ADR-0001).
  const extrasProduct =
    openItemId != null
      ? PRODUCTS.find((p) => p.id === openItemId) ?? null
      : null;
  // Checkout é VIEW, não rota (ADR-0001): pushState ao entrar; o "voltar" do
  // celular dispara popstate e fecha o checkout em vez de sair do site.
  const [view, setView] = useState<"catalogo" | "checkout">("catalogo");
  // Rascunho vive aqui (pai não desmonta) → sobrevive ao "Voltar".
  const checkoutForm = useCheckoutForm();

  // "Ver todos os presentes" some junto com a grade vazia. Tirar o foco fecha o
  // teclado do celular; levá-lo à contagem mantém a posição de quem usa Tab ou
  // leitor de tela. No celular com "Filtros" recolhido a contagem está oculta e
  // o focus() não faz nada: fica só o desfoque.
  const countRef = useRef<HTMLSpanElement>(null);
  const showAllProducts = useCallback(() => {
    // flushSync: a contagem já precisa ter o total novo quando recebe o foco.
    flushSync(clearFilters);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    countRef.current?.focus({ preventScroll: true });
  }, [clearFilters]);

  const openCheckout = useCallback(() => {
    pushOverlayOnce(); // reusa a entrada de overlay do cart (não empilha)
    setView("checkout");
  }, []);
  const closeCheckout = useCallback(() => {
    popOverlayOr(() => setView("catalogo"));
  }, []);

  // Diálogo de extras = overlay (mesmo tratamento de histórico do cart/checkout).
  const openExtras = useCallback(
    (product: Product) => {
      pushOverlayOnce();
      setOpenItemId(product.id);
    },
    [setOpenItemId],
  );
  const dismissExtras = useCallback(
    () => popOverlayOr(() => setOpenItemId(null)),
    [setOpenItemId],
  );
  // Trocar de item dentro do diálogo (setas/swipe): só muda o id → replaceState
  // via useFilter, sem empilhar histórico. Estável p/ não re-assinar o teclado.
  const selectProduct = useCallback(
    (p: Product) => setOpenItemId(p.id),
    [setOpenItemId],
  );

  // "Voltar" do celular (popstate) fecha qualquer overlay aberto → catálogo.
  useEffect(() => {
    const onPop = () => {
      // Se ainda resta um overlay no histórico, o "voltar" desfez um overlay
      // ANINHADO (ex.: imagem ampliada sobre o diálogo) — quem o abriu cuida de
      // fechá-lo; não derrube o diálogo/checkout de baixo.
      if (window.history.state?.overlay) return;
      setView("catalogo");
      setOpenItemId(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [setOpenItemId]);

  // Reabrir via ?item= (reload/link, ADR-0004): no mount, se o id da URL existe,
  // garante a entrada de overlay pra o "voltar" fechar o diálogo; id inexistente
  // → limpa. Lê o id inicial via ref pra ser um efeito de mount (sem re-disparar).
  const mountItemRef = useRef(openItemId);
  useEffect(() => {
    const id = mountItemRef.current;
    if (id == null) return;
    if (PRODUCTS.some((p) => p.id === id)) pushOverlayOnce();
    else setOpenItemId(null);
  }, [setOpenItemId]);

  // Navegação entre itens dentro do diálogo (ADR-0004): percorre a lista
  // filtrada, pulando esgotados. Nas pontas o vizinho é null → a seta some.
  const nav = itemNavigation(filter.filtered, openItemId);

  if (view === "checkout") {
    return (
      <Checkout
        form={checkoutForm}
        onClose={closeCheckout}
        onSent={closeCheckout} // decisão C: volta pro catálogo, mantém carrinho
      />
    );
  }

  return (
    <div className="app">
      <Header />

      <main className="app__main">
        <div className="app__container">
          <FilterBar
            category={filter.category as any}
            setCategory={filter.setCategory}
            sortOrder={filter.sortOrder}
            setSortOrder={filter.setSortOrder}
            search={filter.search}
            setSearch={filter.setSearch}
            total={filter.total}
            countRef={countRef}
          />
          {/* Catálogo inteiro, não a lista filtrada: o aviso não deve sumir
              porque o filtro atual esconde o item em promoção. */}
          <PromoBanner products={PRODUCTS} />
          <ProductGrid
            products={filter.filtered}
            onOpenExtras={openExtras}
            onClearFilters={showAllProducts}
          />
        </div>
      </main>

      <CartFab />
      <SocialFab />
      <CartDrawer onCheckout={openCheckout} />
      <ExtrasDialog
        product={extrasProduct}
        prevProduct={nav.prev}
        nextProduct={nav.next}
        index={nav.index}
        total={nav.total}
        onSelect={selectProduct}
        onClose={() => setOpenItemId(null)}
        onDismiss={dismissExtras}
      />
    </div>
  );
}

export default function App() {
  return (
    // Por fora do CartProvider: o carrinho também calcula preço com esta data.
    <HojeProvider>
      <CartProvider>
        {/* ToastProvider acima de CatalogPage: o aviso vive fora da troca de view
            (catálogo↔checkout) e sobrevive ao retorno pós-envio do pedido. */}
        <ToastProvider>
          {/* Pré-carrega em background os vídeos dos destaques (irmão de CatalogPage
              p/ sobreviver à troca catálogo↔checkout, que desmonta o catálogo). */}
          <MediaPreloader />
          <CatalogPage />
          {/* Banner LGPD: liga Meta Pixel e Google Ads só após consentimento (opt-in). */}
          <ConsentBanner />
        </ToastProvider>
      </CartProvider>
    </HojeProvider>
  );
}
