// ─── Types ───────────────────────────────────────────────────────────────────

export type Category = "buques" | "buques-cetim" | "cestas" | "doces" | "misc";

// Variante de um produto (ADR-0005): opção mutuamente exclusiva escolhida no diálogo.
// Carrega preço ABSOLUTO (não delta) e pode sobrepor a imagem e o nº de chocolates.
export interface ProductVariant {
  id: string; // estável, ex: "3-girassois"
  label: string; // rótulo exibido, ex: "3 girassóis"
  price: number; // em centavos BRL — preço absoluto desta variante
  image?: string; // opcional: sobrepõe a mídia no diálogo (poster/zoom). Dado futuro.
  maxChocolates?: number; // opcional: sobrepõe o maxChocolates do produto
}

// Promoção por tempo limitado (campo opcional em `Product`).
// `price` é o preço promocional ABSOLUTO em centavos; `expiresAt` é o último dia
// de validade (inclusive), em ISO `YYYY-MM-DD` para comparação segura.
export interface ProductPromo {
  price: number; // em centavos BRL, ex: 8990 = R$89,90
  expiresAt: string; // ISO date, ex: "2026-11-21"
  image?: string; // opcional: imagem só da campanha; expira junto com a promoção
}

export interface Product {
  id: number;
  name: string;
  slug: string; // vira a URL `/produto/<slug>`; não muda depois que essa rota estiver no ar
  description: string;
  price: number; // em centavos BRL, ex: 7990 = R$79,90. Com `variants`, é o "a partir de" (menor variante).
  category: Category;
  image: string; // caminho relativo a /public, ex: "/images/produto.jpg"
  video?: string; // caminho relativo a /public, ex: "/vids/produto.mp4". Quando presente, substitui a imagem no diálogo (autoplay/loop, sem controles). image vira o poster/fallback.
  lazyVideo?: boolean; // true = carrega sob demanda (preload "metadata"); false/ausente = carrega imediatamente (preload "auto")
  featured?: boolean;
  inStock?: boolean;
  maxChocolates?: number; // buquês: controla a seção de chocolates (0/ausente = sem chocolate). Com `variants`, é o default sobreposto pela variante.
  note?: string; // observação visível no card (ex.: pelúcia pode variar)
  exclusiveExtras?: boolean; // cestas: balão e plaquinha são mutuamente exclusivos
  hideBalao?: boolean; // não oferecer balão como adicional (cesta que já vem com balão, ou item sem opção de balão)
  hidePlaquinha?: boolean; // não oferecer plaquinha como adicional
  hideCartao?: boolean; // não oferecer cartão como adicional (item que já é um cartão, ou sem essa opção)
  polaroidesMax?: number; // sobrepõe o limite de fotos da categoria (0 = não oferece polaroides). Ver polaroidesMax().
  variants?: ProductVariant[]; // opções por produto (ADR-0005); quando presente, o cliente escolhe uma no diálogo
  promo?: ProductPromo; // promoção por tempo limitado; `price` segue sendo o preço original (riscado na vitrine)
}

// ─── Extras ──────────────────────────────────────────────────────────────────

export type ChocolateOption =
  | "ferrero"
  | "sonho_de_valsa"
  | "rafaello"
  | "ouro_branco";

export interface ChocolateExtra {
  id: ChocolateOption;
  name: string;
  price: number;
  unavailable?: boolean; // esgotado: aparece na lista mas não pode ser selecionado
}

export const CHOCOLATE_OPTIONS: ChocolateExtra[] = [
  { id: "ferrero", name: "Ferrero Rocher", price: 700 },
  { id: "sonho_de_valsa", name: "Sonho de Valsa", price: 300 },
  { id: "rafaello", name: "Rafaello", price: 400 },
  { id: "ouro_branco", name: "Ouro Branco", price: 300 },
];

// Balloon options — display names match what's printed on each balloon
export const BALAO_OPTIONS = [
  "Te Amo",
  "Com Carinho",
  "Parabéns (Rosa)",
  "Com Carinho (rosa)",
  "Parabéns (Verm.)",
  "Te Amo Mãe",
] as const;
export type BalaoOption = (typeof BALAO_OPTIONS)[number];

// Plaquinhas agrupadas pela imagem de referência. O 1º grupo tem uma imagem por
// modelo; nos demais, uma imagem mostra o grupo todo (da esquerda p/ a direita,
// de cima p/ baixo). O diálogo liga cada imagem ao seu grupo.
export const PLAQUINHA_OPTIONS_BY_GROUP = [
  // Ilustradas
  [
    "Bailarina Loira",
    "Bailarina Morena",
    "Formatura Loira",
    "Formatura Morena",
    "Formatura ABC",
  ],
  // plaquinhas1.jpg
  [
    "Amor",
    "Parabéns pelo seu Dia",
    "Te Amo",
    "Vó te Amo",
    "Parabéns pela Formatura",
    "Sucesso",
  ],
  // plaquinhas2.jpg
  [
    "Gratidão",
    "Com Amor",
    "Parabéns",
    "Quer Casar Comigo?",
    "Quer Namorar Comigo?",
    "Você é Especial",
  ],
  // plaquinhas3.jpg
  [
    "Com Carinho",
    "Sucesso",
    "Te Amo Mãe",
    "Mãe Você é Especial",
    "Mãe Te Amo",
    "Te Amo",
  ],
] as const;

export const PLAQUINHA_OPTIONS = PLAQUINHA_OPTIONS_BY_GROUP.flat();
export type PlaquinhaOption = (typeof PLAQUINHA_OPTIONS)[number];

// Cartão (grátis): "branco" = o cliente escreve a mensagem; "pre_escrito" =
// cartão padrão já escrito (sem texto do cliente).
export type CartaoTipo = "branco" | "pre_escrito";

export interface BuqueExtras {
  balao: BalaoOption | null; // null = not selected
  plaquinha: PlaquinhaOption | null;
  cartao: CartaoTipo | null; // null = sem cartão; "branco" ou "pre_escrito"
  cartaoMensagem?: string; // texto escrito pelo cliente (quando cartao === "branco")
  chocolates: Partial<Record<ChocolateOption, number>>;
  polaroides?: boolean; // fotos polaroide impressas (só buquês); limite/preço vêm do produto
  // Plaquinha feita com a foto do cliente (enviada no WhatsApp). Conta como
  // plaquinha: só uma das duas por item, e segue `hidePlaquinha`/`exclusiveExtras`.
  tagPersonalizada?: boolean;
}

export const EXTRAS_PRICES = {
  balao: 1000,
  plaquinha: 990,
  tagPersonalizada: 1990,
  // Polaroides: duas faixas, escolhidas pelo limite de fotos do produto.
  polaroidesAte3: 1490,
  polaroidesAte6: 2490,
} as const;

// ─── Polaroides ───────────────────────────────────────────────────────────────
// Adicional só de buquês: o cliente manda as fotos no WhatsApp depois da compra.
// O limite de fotos (e com ele o preço) vem da categoria; buquês de uma flor só
// levam até 3, como os de rosa de cetim com chocolate. `polaroidesMax` no produto
// sobrepõe o default — 0 = não oferece.
const POLAROIDES_MAX_BY_CATEGORY: Record<Category, number> = {
  buques: 6,
  "buques-cetim": 3,
  cestas: 0,
  doces: 0,
  misc: 0,
};

// Limite de fotos do produto. 0 = o produto não oferece polaroides.
export function polaroidesMax(product: Product): number {
  return product.polaroidesMax ?? POLAROIDES_MAX_BY_CATEGORY[product.category];
}

// Preço das polaroides do produto, em centavos. 0 quando não oferece.
export function polaroidesPrice(product: Product): number {
  const max = polaroidesMax(product);
  if (max <= 0) return 0;
  return max <= 3 ? EXTRAS_PRICES.polaroidesAte3 : EXTRAS_PRICES.polaroidesAte6;
}

// Total dos adicionais. Precisa do produto porque o preço das polaroides varia
// por produto (ver polaroidesPrice).
export function extrasTotal(extras: BuqueExtras, product: Product): number {
  const chocTotal = CHOCOLATE_OPTIONS.reduce(
    (sum, c) => sum + (extras.chocolates[c.id] ?? 0) * c.price,
    0,
  );
  return (
    (extras.balao ? EXTRAS_PRICES.balao : 0) +
    (extras.plaquinha ? EXTRAS_PRICES.plaquinha : 0) +
    (extras.tagPersonalizada ? EXTRAS_PRICES.tagPersonalizada : 0) +
    (extras.polaroides ? polaroidesPrice(product) : 0) +
    chocTotal
  );
}

// ─── Preço por variante (ADR-0005) ─────────────────────────────────────────────
// Ponto único de verdade do preço-base: a variante escolhida sobrepõe o do produto.
// Usar SEMPRE em vez de `product.price` (carrinho, checkout, mensagem, diálogo),
// senão o total diverge quando há variantes.
export function basePrice(
  product: Product,
  variant: ProductVariant | null | undefined,
  today: string | null,
): number {
  return variant?.price ?? activePromo(product, today)?.price ?? product.price;
}

// Ponto único de verdade da imagem: variante > promoção > produto. Usar SEMPRE em
// vez de `product.image` (card, carrinho, diálogo), senão a imagem da campanha
// aparece num lugar e não no outro — ou sobrevive ao fim da promoção.
export function baseImage(
  product: Product,
  variant: ProductVariant | null | undefined,
  today: string | null,
): string {
  return variant?.image ?? activePromo(product, today)?.image ?? product.image;
}

// Preço "a partir de" para o card: a menor variante, ou o próprio price quando não há.
export function priceFrom(
  product: Product,
  today: string | null,
): number {
  if (!product.variants?.length)
    return activePromo(product, today)?.price ?? product.price;
  return Math.min(...product.variants.map((v) => v.price));
}

// ─── Promoções ───────────────────────────────────────────────────────────────
// Funções PURAS: recebem o "hoje" SEMPRE de quem chama (nos componentes, de
// useHoje()), sem valor padrão: quem mostra e quem cobra usam a mesma data
// (ADR-0009, adendo 3, B). `null` = ainda sem data, e sem data não há promoção.
// Datas em ISO `YYYY-MM-DD` comparam lexicograficamente, o
// que dispensa parser e fuso horário.

// "Hoje" no calendário LOCAL do visitante, em ISO. É o relógio do cliente, não
// do servidor. Só o HojeContext chama esta função; o resto do app usa useHoje().
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// A promoção do produto, ou null se não há / já venceu.
// `expiresAt` é o ÚLTIMO dia válido (inclusive).
// Promoção + variantes não é suportado (o preço da variante é absoluto e venceria
// a promo): nesse caso devolve null, para o card não anunciar desconto que o
// carrinho não aplica.
export function activePromo(
  product: Product,
  today: string | null,
): ProductPromo | null {
  const { promo, variants } = product;
  if (!today || !promo || variants?.length) return null;
  return today <= promo.expiresAt ? promo : null;
}

// Dias restantes CONTANDO hoje: 1 = último dia, 0 = vencida.
// Ambas as datas são lidas como UTC, então o horário de verão não desloca a conta.
export function promoDaysLeft(
  promo: ProductPromo,
  today: string | null,
): number {
  if (!today) return 0;
  const DIA_MS = 86_400_000;
  const fim = Date.parse(`${promo.expiresAt}T00:00:00Z`);
  const hoje = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(fim) || Number.isNaN(hoje)) return 0;
  return Math.max(0, Math.round((fim - hoje) / DIA_MS) + 1);
}

// Desconto em pontos percentuais inteiros (para o selo "-10%").
export function promoDiscountPct(
  product: Product,
  promo: ProductPromo,
): number {
  if (product.price <= 0) return 0;
  return Math.round((1 - promo.price / product.price) * 100);
}

// ─── Category labels ──────────────────────────────────────────────────────────

export const CATEGORY_LABELS: Record<Category, string> = {
  buques: "Buquês",
  "buques-cetim": "Buquês Doce",
  cestas: "Cestas",
  doces: "Doces",
  misc: "Diversos",
};

// ─── Products ────────────────────────────────────────────────────────────────

export const PRODUCTS: Product[] = [
  // ── Buquês ───────────────────────────────────────────────────────────────
  {
    id: 40,
    name: "Buquê 1 Rosa Importada",
    slug: "buque-1-rosa-importada",
    description:
      "Buquê com 1 rosa importada, baby breath e folhagem, embrulho temático com laço.",
    price: 4990,
    category: "buques",
    image: "/images/buque-1-rosa-importada.jpeg",
    polaroidesMax: 3, // buquê de uma flor só: até 3 fotos
    maxChocolates: 3,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 45,
    name: "Buquê 1 Rosa Nacional",
    slug: "buque-1-rosa-nacional",
    description:
      "Buquê com 1 rosa nacional, baby breath, solidago e folhagem, embrulho temático com laço.",
    price: 3990,
    category: "buques",
    image: "/images/buque-1-rosa-nacional.jpeg",
    polaroidesMax: 3, // buquê de uma flor só: até 3 fotos
    maxChocolates: 3,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 3,
    name: "Buquê 3 Rosas Cor de Rosa",
    slug: "buque-3-rosas-cor-de-rosa",
    description:
      "Buquê com 3 rosas cor de rosa, baby breath e folhagem, embrulho temático com laço.",
    price: 8990,
    category: "buques",
    image: "/images/buque-3-rosas-cor-de-rosa.jpeg",
    maxChocolates: 3,
    inStock: false,
    note: "Obs: pode haver pequenas variações de tonalidade. A embalagem/folhagem podem variar.",
  },
  {
    id: 4,
    name: "Buquê 5 Rosas Importadas",
    slug: "buque-5-rosas-importadas",
    description:
      "Buquê com 5 rosas vermelhas importadas e folhagem verde, embrulho vermelho elegante.",
    price: 15490,
    category: "buques",
    image: "/images/buque-5-rosas-importadas.jpeg",
    video: "/vids/buque-5-rosas-importadas.mp4",
    lazyVideo: false,
    maxChocolates: 5,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 6,
    name: "Buquê 3 Rosas Vermelhas Importadas",
    slug: "buque-3-rosas-vermelhas-importadas",
    description:
      "Buquê com 3 rosas vermelhas importadas, baby breath e folhagem, embrulho vermelho.",
    price: 11990,
    category: "buques",
    image: "/images/buque-3-rosas-vermelhas-importadas.jpeg",
    maxChocolates: 3,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 47,
    name: "Buquê 5 Rosas Nacionais",
    slug: "buque-5-rosas-nacionais",
    description:
      "Buquê com 5 rosas vermelhas nacionais, baby breath e folhagem, embrulho temático com laço.",
    price: 12490,
    category: "buques",
    image: "/images/buque-5-rosas-nacionais.jpeg",
    maxChocolates: 5,
    note: "Obs: a embalagem/folhagem podem variar.",
    promo: {
      price: 8990,
      expiresAt: "2026-11-30",
      image: "/images/buque-5-rosas-nacionais-promo.jpeg",
    },
  },
  {
    id: 41,
    name: "Buquê 3 Rosas Nacionais",
    slug: "buque-3-rosas-nacionais",
    description:
      "Buquê com 3 rosas vermelhas nacionais, baby breath e folhagem, embrulho temático com laço.",
    price: 8990,
    category: "buques",
    image: "/images/buque-3-rosas-vermelhas-nacionais.jpeg",
    maxChocolates: 5,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 38,
    name: "Buquê de Lírio Oriental Rosa",
    slug: "buque-de-lirio-oriental-rosa",
    description:
      "Buquê estilo coreano feito de lírio oriental rosa e alstroemélias rosas, montado em espuma floral hidratada.",
    note: "Obs: pode haver variação na cor das alstroemélias e/ou na embalagem.",
    price: 15990,
    category: "buques",
    image: "/images/buque-lirio-oriental-rosa.jpeg",
    maxChocolates: 6,
  },
  {
    id: 39,
    name: "Buquê de Flores do Campo",
    slug: "buque-de-flores-do-campo",
    description:
      "Feito com flores variadas e coloridas, de acordo com a disponibilidade do dia.",
    note: "Obs: a embalagem/folhagem podem variar.",
    price: 6990,
    category: "buques",
    image: "/images/buque-de-flores-do-campo.jpeg",
    maxChocolates: 5,
  },
  {
    id: 59,
    name: "Buquê Van Gogh - Noite Estrelada",
    slug: "buque-van-gogh-noite-estrelada",
    description:
      'Buquê inspirado em "A Noite Estrelada", de Van Gogh, com embrulho temático da obra.',
    price: 11490,
    category: "buques",
    image: "/images/buque-van-gogh.jpeg",
    maxChocolates: 6,
    hideBalao: true,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 36,
    name: "Buquê 10 Rosas Importadas",
    slug: "buque-10-rosas-importadas",
    description:
      "Buquê com 10 rosas importadas, baby breath e folhagem, embrulho elegante com laço.",
    price: 30490,
    category: "buques",
    image: "/images/buque-10-rosas-importadas.jpeg",
    maxChocolates: 10,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 7,
    name: "Buquê Medelin",
    slug: "buque-medelin",
    description:
      "Buquê com 3 rosas vermelhas importadas e 1 girassol, solidago, baby breath, embrulho preto e dourado.",
    price: 13490,
    category: "buques",
    image: "/images/buque-3-rosas-importadas-1-girassol.jpeg",
    video: "/vids/buque-medelin.mp4",
    lazyVideo: false,
    maxChocolates: 5,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 21,
    name: "Buquê Girassol Tradicional",
    slug: "buque-girassol-tradicional",
    description:
      "Buquê de girassóis com baby breath e folhagem, embrulho temático com laço.",
    price: 7990, // "a partir de" = menor variante (2 girassóis)
    category: "buques",
    image: "/images/buque-girassol-2.jpeg",
    featured: true,
    maxChocolates: 4, // default/fallback; cada variante sobrepõe
    note: "Obs: a embalagem/folhagem podem variar.",
    variants: [
      {
        id: "2-girassois",
        label: "2 girassóis",
        price: 7990,
        maxChocolates: 4,
      },
      {
        id: "3-girassois",
        label: "3 girassóis",
        image: "/images/buque-girassol-3.jpeg",
        price: 10490,
        maxChocolates: 6,
      },
      {
        id: "4-girassois",
        label: "4 girassóis",
        price: 13990,
        maxChocolates: 8,
      },
    ],
  },
  {
    id: 25,
    name: "Buquê 1 Girassol com Mosquitinho Azul",
    slug: "buque-1-girassol-com-mosquitinho-azul",
    description:
      "Buquê com 1 girassol e mosquitinho azul, embrulho temático com laço.",
    price: 6990,
    category: "buques",
    image: "/images/buque-1-girassol-Mos-Azul.jpeg",
    polaroidesMax: 3, // buquê de uma flor só: até 3 fotos
    maxChocolates: 4,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 26,
    name: "Buquê Alstroemélias Rosas",
    slug: "buque-alstroemelias-rosas",
    description:
      "Buquê de alstroemélias rosas (astromélias), embrulho temático com laço.",
    note: "Obs: a embalagem/folhagem podem variar.",
    price: 7990,
    category: "buques",
    image: "/images/buque_astromelias_rosa.jpeg",
    maxChocolates: 3,
  },
  {
    id: 27,
    name: "Buquê Alstroemélias Laranjas",
    slug: "buque-alstroemelias-laranjas",
    description:
      "Buquê de alstroemélias laranjas (astromélias), embrulho temático com laço.",
    note: "Obs: a embalagem/folhagem podem variar.",
    price: 7990,
    category: "buques",
    image: "/images/buque_astromelias_laranja.jpeg",
    maxChocolates: 3,
  },
  {
    id: 63,
    name: "Buquê Alstroemélias Azuis",
    slug: "buque-alstroemelias-azuis",
    description:
      "Buquê de alstroemélias azuis (astromélias), embrulho temático com laço.",
    note: "Obs: a embalagem/folhagem podem variar.",
    price: 8490,
    category: "buques",
    image: "/images/buque-astromelias-azul.jpeg",
    maxChocolates: 6,
    polaroidesMax: 6,
  },
  {
    id: 34,
    name: "Buquê Girassol",
    slug: "buque-girassol",
    description: "Buquê com 1 girassol, embrulho temático com laço.",
    note: "Obs: a embalagem/folhagem podem variar.",
    price: 4990,
    category: "buques",
    image: "/images/buque-girassol-normal.jpeg",
    polaroidesMax: 3, // buquê de uma flor só: até 3 fotos
    maxChocolates: 3,
  },
  {
    id: 44,
    name: "Buquê de Letras",
    slug: "buque-de-letras",
    description:
      "Buquê com 15 a 17 rosas importadas e letra feita com flores naturais.",
    price: 49990,
    category: "buques",
    image: "/images/buque-letras.jpeg",
    note: "Obs: a letra é personalizada (combinada no pedido). A embalagem/folhagem podem variar.",
  },

  // ── Buquês da princesa: 1 gérbera + mosquitinho, embrulho e plaquinha temáticos ─
  // Mesmo preço e mesmos adicionais (só chocolate, até 2) para os seis.
  {
    id: 48,
    name: "Buquê da Princesa Jasmine",
    slug: "buque-da-princesa-jasmine",
    description:
      "Buquê com 1 gérbera amarela, mosquitinho e samambaia, embrulho azul e branco com laço e plaquinha da princesa Jasmine.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-1.jpeg",
    maxChocolates: 2,
    hideBalao: true, // adicional: apenas chocolate (sem balão, plaquinha, cartão ou polaroides)
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },
  {
    id: 49,
    name: "Buquê da Princesa Cinderela",
    slug: "buque-da-princesa-cinderela",
    description:
      "Buquê com 1 gérbera branca, mosquitinho e samambaia, embrulho azul com laço e plaquinha da princesa Cinderela.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-2.jpeg",
    maxChocolates: 2,
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },
  {
    id: 50,
    name: "Buquê da Princesa Moana",
    slug: "buque-da-princesa-moana",
    description:
      "Buquê com 1 gérbera laranja, mosquitinho e samambaia, embrulho branco e verde com laço e plaquinha da princesa Moana.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-3.jpeg",
    maxChocolates: 2,
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },
  {
    id: 51,
    name: "Buquê da Princesa Branca de Neve",
    slug: "buque-da-princesa-branca-de-neve",
    description:
      "Buquê com 1 gérbera amarela, mosquitinho e samambaia, embrulho branco e azul com laço e plaquinha da princesa Branca de Neve.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-4.jpeg",
    maxChocolates: 2,
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },
  {
    id: 52,
    name: "Buquê da Princesa Ariel",
    slug: "buque-da-princesa-ariel",
    description:
      "Buquê com 1 gérbera vermelha, mosquitinho e folhagem, embrulho vermelho e branco com laço e plaquinha da princesa Ariel.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-5.jpeg",
    maxChocolates: 2,
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },
  {
    id: 53,
    name: "Buquê da Princesa Rapunzel",
    slug: "buque-da-princesa-rapunzel",
    description:
      "Buquê com 1 gérbera rosa, mosquitinho e samambaia, embrulho rosa e branco com laço e plaquinha da princesa Rapunzel.",
    price: 5490,
    category: "buques",
    image: "/images/buque-princesa-6.jpeg",
    maxChocolates: 2,
    hideBalao: true,
    hidePlaquinha: true,
    hideCartao: true,
    polaroidesMax: 0,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },

  {
    id: 60,
    name: "Buquê Bailarina",
    slug: "buque-bailarina",
    description:
      "Buquê com flores e folhagem, embrulho temático com laço e bailarina decorativa.",
    price: 4990,
    category: "buques",
    image: "/images/buque-bailarina.jpeg",
    maxChocolates: 3,
    hideBalao: true,
    hidePlaquinha: true,
    polaroidesMax: 3,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },

  {
    id: 61,
    name: "Buquê Colors",
    slug: "buque-colors",
    description:
      "Buquê com 5 rosas nacionais coloridas, baby breath e folhagem, embrulho temático com laço.",
    price: 12490,
    category: "buques",
    image: "/images/buque-5-rosas-coloridas.jpeg",
    maxChocolates: 6,
    polaroidesMax: 6,
    note: "Obs: a embalagem/folhagem podem variar.",
  },
  {
    id: 62,
    name: "Buquê Formatura",
    slug: "buque-formatura",
    description:
      "Buquê temático de formatura com flores e folhagem, embrulho temático com laço.",
    price: 7990,
    category: "buques",
    image: "/images/buque-formatura.jpeg",
    maxChocolates: 5,
    hideBalao: true,
    polaroidesMax: 3,
    note: "Obs: consulte a disponibilidade. Podem haver pequenas mudanças na composição.",
  },

  {
    id: 22,
    name: "Cartão Buquê",
    slug: "cartao-buque",
    description:
      "Cartão em formato de buquê com mensagem, embrulho temático com laço.",
    price: 6490,
    category: "buques",
    image: "/images/buque-cartao.jpeg",
    hideBalao: true, // adicional: apenas plaquinha (sem balão e sem chocolate)
    polaroidesMax: 0,
  },
  {
    id: 42,
    name: "Solitário de Rosa",
    slug: "solitario-de-rosa",
    description: "Rosa solitária com folhagem, embrulho temático com laço.",
    price: 2290,
    category: "buques",
    image: "/images/solitario-rosa.jpeg",
    hideBalao: true, // sem adicionais: nem balão, nem plaquinha, nem chocolate
    hidePlaquinha: true,
    polaroidesMax: 0,
    note: "Obs: a embalagem/folhagem podem variar.",
  },

  // ── Buquês de rosa de cetim com chocolates inclusos ────────────────────────
  // Sem `maxChocolates`: chocolate já vem no buquê, então só aceitam balão/plaquinha.
  {
    id: 8,
    name: "Buquê 1 Rosa de Cetim + 6 Sonho de Valsa",
    slug: "buque-1-rosa-de-cetim-6-sonho-de-valsa",
    description:
      "Buquê com 1 rosa de cetim e 6 bombons Sonho de Valsa, embrulho temático com laço.",
    price: 3990,
    category: "buques-cetim",
    image: "/images/buque-cetim-6-sonho-de-valsa.jpeg",
  },
  {
    id: 9,
    name: "Buquê 1 Rosa de Cetim + 3 Ouro Branco e 3 Sonho de Valsa",
    slug: "buque-1-rosa-de-cetim-3-ouro-branco-e-3-sonho-de-valsa",
    description:
      "Buquê com 1 rosa de cetim, 3 Ouro Branco e 3 Sonho de Valsa, embrulho temático com laço.",
    price: 3990,
    category: "buques-cetim",
    image: "/images/buque-cetim-3-ouro-branco-3-sonho-de-valsa.jpeg",
  },
  {
    id: 10,
    name: "Buquê 1 Rosa de Cetim + 6 Ouro Branco",
    slug: "buque-1-rosa-de-cetim-6-ouro-branco",
    description:
      "Buquê com 1 rosa de cetim e 6 bombons Ouro Branco, embrulho temático com laço.",
    price: 3990,
    category: "buques-cetim",
    image: "/images/buque-cetim-6-ouro-branco.jpeg",
  },
  {
    id: 11,
    name: "Buquê 1 Rosa de Cetim + 7 Ferrero Rocher",
    slug: "buque-1-rosa-de-cetim-7-ferrero-rocher",
    description:
      "Buquê com 1 rosa de cetim e 7 Ferrero Rocher, embrulho vermelho com laço.",
    price: 5990,
    category: "buques-cetim",
    image: "/images/buque-cetim-7-ferrero-rocher.jpeg",
  },
  {
    id: 12,
    name: "Buquê 1 Rosa de Cetim + 7 Rafaello",
    slug: "buque-1-rosa-de-cetim-7-rafaello",
    description: "Buquê com 1 rosa de cetim e 7 Rafaello, embrulho com laço.",
    price: 4990,
    category: "buques-cetim",
    image: "/images/buque-cetim-7-rafaello.jpeg",
  },
  {
    id: 35,
    name: "Buquê Amor Eterno",
    slug: "buque-amor-eterno",
    description: "Contém: 1 balão Te Amo, 3 rosas de cetim, 8 Sonho de Valsa.",
    price: 6990,
    category: "buques-cetim",
    image: "/images/buque-amor-eterno.jpeg",
    hideBalao: true,
    hidePlaquinha: true,
  },
  {
    id: 43,
    name: "Buquê Amor Eterno Rosa",
    slug: "buque-amor-eterno-rosa",
    description:
      "Contém: 1 balão Com Carinho, 3 rosas de cetim rosa, 4 Ouro Branco e 4 Sonho de Valsa.",
    price: 6990,
    category: "buques-cetim",
    image: "/images/buque-amor-eterno-rosa.jpeg",
    hideBalao: true,
    hidePlaquinha: true,
  },
  {
    id: 23,
    name: "Buquê Angel",
    slug: "buque-angel",
    description:
      "Buquê Angel com 4 sonhos de valsa, 2 ouro branco e 2 kit-kat.",
    price: 6990,
    category: "buques-cetim",
    image: "/images/buque-angel.jpeg",
    inStock: false,
  },
  {
    id: 24,
    name: "Buquê Stitch",
    slug: "buque-stitch",
    description:
      "Buquê Stitch com 4 sonhos de valsa, 2 ouro branco e 2 bis extra.",
    price: 6990,
    category: "buques-cetim",
    image: "/images/buque-stitch.jpeg",
  },

  // ── Cestas ───────────────────────────────────────────────────────────────
  {
    id: 1,
    name: "Box for Man",
    slug: "box-for-man",
    description:
      "Contém: 1 cerveja imigração, 1 cerveja Corona, Ferrero Rocher c3, 1 Pringles, baldinho de metal.",
    price: 7990,
    category: "cestas",
    image: "/images/box-for-man.jpeg",
    exclusiveExtras: true,
  },
  {
    id: 2,
    name: "Box for Lovers",
    slug: "box-for-lovers",
    description:
      "Contém: pelúcia, 1 vinho chileno, castanha, torradinha, 2 KitKat, Nutella, Ferrero Rocher c/4, caixa MDF.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 18990,
    category: "cestas",
    image: "/images/box-for-lovers.jpeg",
    exclusiveExtras: true,
  },

  {
    id: 13,
    name: "Cesta Te Amo",
    slug: "cesta-te-amo",
    description:
      "Contém: 1 pelúcia GG, 2 KitKat, 1 Nutella 140g, Ferrero Rocher c/3.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 18990,
    category: "cestas",
    image: "/images/cesta-te-amo.jpeg",
    exclusiveExtras: true,
  },
  {
    id: 14,
    name: "Cesta Love",
    slug: "cesta-love",
    description:
      "Contém: 1 pelúcia G, 1 KitKat, 1 Nutella 140g, Ferrero Rocher c/3, 1 Kinder Bueno.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 13990,
    category: "cestas",
    image: "/images/cesta-love.jpeg",
    exclusiveExtras: true,
  },
  {
    id: 15,
    name: "Cesta Encanto",
    slug: "cesta-encanto",
    description:
      "Contém: 1 pelúcia M, 1 balão coração, 1 KitKat e 15 itens diversos.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 7990,
    category: "cestas",
    image: "/images/cesta-encanto.jpeg",
    exclusiveExtras: true,
    hideBalao: true,
  },
  {
    id: 16,
    name: "Box Você é Especial",
    slug: "box-voce-e-especial",
    description:
      "Contém: 1 pelúcia G, 1 balão coração, 1 KitKat, 2 bombons, Ferrero Rocher c/3.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 8990,
    category: "cestas",
    image: "/images/box-voce-e-especial.jpeg",
    exclusiveExtras: true,
    hideBalao: true,
  },
  {
    id: 17,
    name: "Box 5",
    slug: "box-5",
    description:
      "Contém: 1 pelúcia M, 1 balão coração, 3 rosas, Ferrero Rocher c/4, 1 Kinder Bueno.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 14990,
    category: "cestas",
    image: "/images/box-5.jpeg",
    inStock: false,
    exclusiveExtras: true,
    hideBalao: true,
  },
  {
    id: 18,
    name: "Box 6",
    slug: "box-6",
    description:
      "Contém: 1 pelúcia G, 1 balão coração, 3 rosas, Ferrero Rocher c/8, 1 Kinder Bueno, 1 Nutella, 2 Bis Extra.",
    note: "Obs: pelúcia pode variar da imagem.",
    price: 24990,
    category: "cestas",
    image: "/images/box-6.jpeg",
    inStock: false,
    exclusiveExtras: true,
    hideBalao: true,
  },
  {
    id: 19,
    name: "Box Café da Manhã",
    slug: "box-cafe-da-manha",
    description: "Contém um mix de 30 itens de café da manhã.",
    price: 7490,
    category: "cestas",
    image: "/images/box-cafe-da-manha.jpeg",
    exclusiveExtras: true,
  },
  {
    id: 31,
    name: "Mini Cesta Café da Manhã",
    slug: "mini-cesta-cafe-da-manha",
    description: "Contém: 30 itens de café da manhã.",
    price: 6990,
    category: "cestas",
    image: "/images/mini-cesta-cafe-da-manha.jpeg",
    hidePlaquinha: true,
  },
  {
    id: 32,
    name: "Box Mãe Amor Infinito",
    slug: "box-mae-amor-infinito",
    description: "Contém: arranjo com 3 rosas, Ferrero Rocher c/8.",
    price: 11490,
    category: "cestas",
    image: "/images/box-mae-amor-infinito.jpeg",
    hidePlaquinha: true,
  },
  {
    id: 33,
    name: "Box Mulher Incrível",
    slug: "box-mulher-incrivel",
    description: "Contém: arranjo com 3 rosas, trufas 195g.",
    price: 8990,
    category: "cestas",
    image: "/images/box-mulher-incrivel.jpeg",
    inStock: false,
    hidePlaquinha: true,
  },
  {
    id: 20,
    name: "Box Com Carinho",
    slug: "box-com-carinho",
    description: "Contém: 1 balão coração, arranjo com 2 rosas, trufas 55g.",
    price: 7490,
    category: "cestas",
    image: "/images/box-com-carinho.jpeg",
    inStock: false,
    exclusiveExtras: true,
    hideBalao: true,
  },
  {
    id: 57,
    name: "Caixa Coração MDF",
    slug: "caixa-coracao-mdf",
    description:
      "Bandeja de coração em MDF com 10 bombons sortidos, embalada com celofane e laço.",
    price: 4490,
    category: "cestas",
    image: "/images/caixa-coracao.jpeg",
    hideBalao: true, // adicional: apenas cartão
    hidePlaquinha: true,
  },

  // ── Doces ────────────────────────────────────────────────────────────────
  {
    id: 28,
    name: "Ferrero Rocher 3 Unidades",
    slug: "ferrero-rocher-3-unidades",
    description: "Caixa com 3 Ferrero Rocher.",
    price: 1990,
    category: "doces",
    image: "/images/ferrero_3U.jpeg",
  },
  {
    id: 29,
    name: "Ferrero Rocher 4 Unidades",
    slug: "ferrero-rocher-4-unidades",
    description: "Caixa com 4 Ferrero Rocher.",
    price: 2490,
    category: "doces",
    image: "/images/ferrero_4U.jpeg",
  },
  {
    id: 30,
    name: "Ferrero Rocher 8 Unidades",
    slug: "ferrero-rocher-8-unidades",
    description: "Caixa com 8 Ferrero Rocher.",
    price: 4990,
    category: "doces",
    image: "/images/ferrero_8U.jpeg",
  },

  // ── Diversos ─────────────────────────────────────────────────────────────
  {
    id: 55,
    name: "Pelúcia 20cm",
    slug: "pelucia-20cm",
    description: "Pelúcia de 20cm, consulte a disponibilidade no WhatsApp",
    price: 4000,
    category: "misc",
    image: "/images/pelucia-1.jpeg",
  },
  {
    id: 56,
    name: "Pelúcia 30cm",
    slug: "pelucia-30cm",
    description: "Pelúcia de 30cm, consulte a disponibilidade no WhatsApp",
    price: 5000,
    category: "misc",
    image: "/images/pelucia-2.jpeg",
  },
];
