import { PRODUCTS, Product, ProductPromo } from "../data/products";

// Promoção fictícia num buquê real, só para os testes `promocaoNaTela`: o
// catálogo pode ganhar ou perder promoções sem quebrá-los. O jest carrega os
// módulos de novo em cada arquivo de teste, então PRODUCTS não muda nos outros.

// Longe o bastante para nenhuma promoção real do catálogo valer no mesmo dia.
const ULTIMO_DIA = "2035-03-14";

export function criarPromocaoDeTeste(): {
  produto: Product;
  promo: ProductPromo;
  imagemPromo: string;
} {
  // O último que serve, e sem "Popular": se a promoção não o levasse ao topo da
  // grade, o teste de ordem perceberia.
  const produto = PRODUCTS.filter(
    (p) =>
      p.category === "buques" && !p.variants?.length && !p.featured && p.inStock !== false,
  ).pop();
  if (!produto) throw new Error("Nenhum buquê sem variantes em PRODUCTS.");

  const imagemPromo = "/images/promocao-de-teste.jpeg";
  const promo = {
    price: produto.price - 1234,
    expiresAt: ULTIMO_DIA,
    image: imagemPromo,
  };
  produto.promo = promo;
  return { produto, promo, imagemPromo };
}
