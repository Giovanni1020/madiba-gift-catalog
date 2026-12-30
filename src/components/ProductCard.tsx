import React, { useState } from "react";
import {
  Product,
  CATEGORY_LABELS,
  priceFrom,
  baseImage,
  activePromo,
  promoDaysLeft,
  promoDiscountPct,
} from "../data/products";
import { AVISO_CARRINHO_CHEIO, useCart } from "../context/CartContext";
import { useHoje } from "../context/HojeContext";
import { useToast } from "../context/ToastContext";
import "./ProductCard.css";

interface Props {
  product: Product;
  onOpenExtras: (product: Product) => void;
}

function formatPrice(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// 1 dia tem texto próprio, senão sai "faltam 1 dias". 0 não chega aqui:
// activePromo já devolve null quando a promoção venceu.
function diasLabel(dias: number): string {
  if (dias <= 1) return "Último dia!";
  if (dias <= 3) return `Faltam ${dias} dias`;
  return `Termina em ${dias} dias`;
}

export default function ProductCard({ product, onOpenExtras }: Props) {
  const [imgError, setImgError] = useState(false);
  const { addItem } = useCart();
  const { showToast } = useToast();
  const hoje = useHoje();
  const {
    name,
    description,
    category,
    featured,
    inStock = true,
    note,
    variants,
  } = product;
  // Com variantes, o card mostra "a partir de" + a menor variante (ADR-0005).
  const hasVariants = !!variants?.length;
  const displayPrice = priceFrom(product, hoje);
  // Promoção ativa (ADR-0006): o selo substitui o "Popular" e o preço original
  // vira referência riscada. `displayPrice` já é o promocional.
  const promo = activePromo(product, hoje);
  const dias = promo ? promoDaysLeft(promo, hoje) : 0;
  // A promoção pode trazer imagem própria, que volta à normal sozinha no fim.
  const image = baseImage(product, null, hoje);

  const handleAdd = () => {
    if (
      category === "buques" ||
      category === "buques-cetim" ||
      category === "cestas"
    ) {
      onOpenExtras(product);
    } else if (!addItem(product)) {
      showToast(AVISO_CARRINHO_CHEIO, "aviso");
    }
  };

  // Clicar no card faz o mesmo do botão "Adicionar" (só quando disponível).
  const cardActivate = () => {
    if (inStock) handleAdd();
  };

  // Card vira "botão" apenas quando disponível; OOS continua só visual.
  const interactiveProps = inStock
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: cardActivate,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            cardActivate();
          }
        },
        "aria-label": `${name} — adicionar ao carrinho`,
      }
    : {};

  return (
    <article
      className={`card${!inStock ? " card--oos" : ""}`}
      data-testid="product-card"
      {...interactiveProps}
    >
      <div className="card__img-wrap">
        {imgError ? (
          <div className="card__img-placeholder" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="8" fill="#f5ece9" />
              <path
                d="M20 10c-2 0-3.5 1.5-3.5 3.5 0 .8.27 1.53.72 2.1L12 15.75V18h2v9h12v-9h2v-2.25l-5.22-.15A3.5 3.5 0 0 0 23.5 13.5C23.5 11.5 22 10 20 10Zm0 2c.83 0 1.5.67 1.5 1.5S20.83 15 20 15s-1.5-.67-1.5-1.5S19.17 12 20 12Zm-6 8h5v5.5h-5V20Zm6 0h5v5.5h-5V20Z"
                fill="#c2567a"
              />
            </svg>
          </div>
        ) : (
          // Imagem faz parte da área de clique do card (abre o diálogo); a
          // ampliação foi movida para dentro do diálogo.
          // `loading` antes de `src`: na ordem inversa, o Safari ignora o lazy
          // (ADR-0007, adendo).
          <img
            loading="lazy"
            src={image}
            alt={name}
            className="card__img"
            onError={() => setImgError(true)}
          />
        )}
        {promo ? (
          <span className="card__badge card__badge--promo">
            {`−${promoDiscountPct(product, promo)}%`}
          </span>
        ) : (
          featured && (
            <span className="card__badge card__badge--featured">Popular</span>
          )
        )}
        {!inStock && (
          <span className="card__badge card__badge--oos">Esgotado</span>
        )}
      </div>

      <div className="card__body">
        <span className="card__category">{CATEGORY_LABELS[category]}</span>
        <h3 className="card__name">{name}</h3>
        <p className="card__desc">{description}</p>
        {note && <p className="card__note">{note}</p>}
        {promo && (
          // Fica FORA do footer de propósito: o footer precisa ter a mesma
          // altura em todos os cards, senão o botão "Adicionar" desalinha na
          // grade do desktop.
          <div className="card__promo-meta">
            <span className="card__promo-days">
              <i className="card__promo-dot" aria-hidden="true" />
              {diasLabel(dias)}
            </span>
            <s className="card__price-was">
              <span className="sr-only">preço anterior: </span>
              {formatPrice(product.price)}
            </s>
          </div>
        )}
        <div className="card__footer">
          <span
            className={`card__price${promo ? " card__price--promo" : ""}`}
          >
            {hasVariants && (
              <span className="card__price-from">a partir de </span>
            )}
            {formatPrice(displayPrice)}
          </span>
          <button
            className="card__btn"
            disabled={!inStock}
            aria-label={`Adicionar ${name} ao carrinho`}
            onClick={(e) => {
              e.stopPropagation(); // evita disparar também o clique do card
              handleAdd();
            }}
          >
            {inStock ? "Adicionar" : "Esgotado"}
          </button>
        </div>
      </div>
    </article>
  );
}
