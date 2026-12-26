/** @jest-environment node */
import { renderToString } from "react-dom/server";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import ExtrasDialog from "../components/ExtrasDialog";
import ProductCard from "../components/ProductCard";
import PromoBanner from "../components/PromoBanner";
import { PRODUCTS } from "../data/products";
import { CartProvider } from "./CartContext";
import { HojeProvider } from "./HojeContext";

// HTML do servidor (SSG): mesmo gerado com a promoção valendo, sai sem ela, porque
// a página pode ser servida depois do vencimento (ADR-0009, adendo 3, B).

const nada = () => {};

const achado = PRODUCTS.find((p) => p.promo?.image && !p.variants?.length);
if (!achado?.promo?.image)
  throw new Error("Este teste precisa de um produto com promo e imagem em PRODUCTS.");
const produto = achado;
const promo = achado.promo;
const imagemPromo = achado.promo.image;

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

beforeEach(() => {
  const [ano, mes, dia] = promo.expiresAt.split("-").map(Number);
  jest.useFakeTimers().setSystemTime(new Date(ano, mes - 1, dia, 12));
});

afterEach(() => {
  jest.useRealTimers();
});

test("card e diálogo trazem o preço cheio e a imagem normal; nem selo, nem faixa", () => {
  const renderizar = (elemento: JSX.Element) =>
    renderToString(
      <HojeProvider>
        <CartProvider>{elemento}</CartProvider>
      </HojeProvider>,
    );

  const card = renderizar(<ProductCard product={produto} onOpenExtras={nada} />);
  const dialogo = renderizar(
    <ExtrasDialog product={produto} onClose={nada} onDismiss={nada} />,
  );
  for (const html of [card, dialogo]) {
    expect(html).toContain(reais(produto.price));
    expect(html).toContain(`"${produto.image}"`);
    expect(html).not.toContain(reais(promo.price));
    expect(html).not.toContain(imagemPromo);
  }
  expect(card).not.toContain("card__badge--promo");
  expect(card).not.toContain("card__promo-meta");

  expect(renderizar(<PromoBanner products={PRODUCTS} />)).toBe("");
});
