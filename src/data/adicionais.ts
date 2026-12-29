// Plaquinhas e balões: um modelo por linha, com o nome e a foto juntos. É a única
// lista dos dois: os tipos saem daqui, então modelo novo é uma linha só.
//
// O `nome` vai para o carrinho e para a mensagem do WhatsApp. Mudar um nome muda o
// que a loja lê no pedido.

export interface Adicional<T extends string = string> {
  nome: T;
  imagem: string; // caminho em public/
  inteira?: boolean; // arte recortada em fundo branco: aparece inteira em vez de preencher o quadro
}

// Só existe para o TypeScript guardar cada nome como literal, e não como `string`.
const lista = <T extends string>(itens: readonly Adicional<T>[]) => itens;

export const PLAQUINHAS = lista([
  // Ilustradas
  { nome: "Bailarina Loira", imagem: "/images/tag-bailarina-loira.jpeg", inteira: true },
  { nome: "Bailarina Morena", imagem: "/images/tag-bailarina-morena.jpeg", inteira: true },
  { nome: "Formatura Loira", imagem: "/images/tag-formatura-loira.jpeg", inteira: true },
  { nome: "Formatura Morena", imagem: "/images/tag-formatura-morena.jpeg", inteira: true },
  { nome: "Formatura ABC", imagem: "/images/tag-abc.jpeg", inteira: true },
  // Letreiros
  { nome: "Te Amo", imagem: "/images/plaquinha-te-amo.jpeg" },
  { nome: "Te Amo (Coração)", imagem: "/images/plaquinha-te-amo-coracao.jpeg" },
  { nome: "Amor", imagem: "/images/plaquinha-amor.jpeg" },
  { nome: "Com Amor", imagem: "/images/plaquinha-com-amor.jpeg" },
  { nome: "Com Carinho", imagem: "/images/plaquinha-com-carinho.jpeg" },
  { nome: "Você é Especial", imagem: "/images/plaquinha-voce-e-especial.jpeg" },
  { nome: "Gratidão", imagem: "/images/plaquinha-gratidao.jpeg" },
  { nome: "Parabéns", imagem: "/images/plaquinha-parabens.jpeg" },
  { nome: "Parabéns pelo seu Dia", imagem: "/images/plaquinha-parabens-pelo-seu-dia.jpeg" },
  { nome: "Parabéns pela Formatura", imagem: "/images/plaquinha-parabens-pela-formatura.jpeg" },
  { nome: "Sucesso", imagem: "/images/plaquinha-sucesso.jpeg" },
  { nome: "Te Amo Mãe", imagem: "/images/plaquinha-te-amo-mae.jpeg" },
  { nome: "Mãe Te Amo", imagem: "/images/plaquinha-mae-te-amo.jpeg" },
  { nome: "Mãe Você é Especial", imagem: "/images/plaquinha-mae-voce-e-especial.jpeg" },
  { nome: "Vó te Amo", imagem: "/images/plaquinha-vo-te-amo.jpeg" },
  { nome: "Quer Namorar Comigo?", imagem: "/images/plaquinha-quer-namorar-comigo.jpeg" },
  { nome: "Quer Casar Comigo?", imagem: "/images/plaquinha-quer-casar-comigo.jpeg" },
]);
export type PlaquinhaOption = (typeof PLAQUINHAS)[number]["nome"];

// Os nomes repetem o que está impresso em cada balão.
export const BALOES = lista([
  { nome: "Te Amo", imagem: "/images/balao_te_amo.jpeg" },
  { nome: "Com Carinho", imagem: "/images/balao_com_carinho.jpeg" },
  { nome: "Parabéns (Rosa)", imagem: "/images/balao_parabens_rosa.jpeg" },
  { nome: "Parabéns (Verm.)", imagem: "/images/balao_parabens_vermelho.jpeg" },
]);
export type BalaoOption = (typeof BALOES)[number]["nome"];

// Miniaturas de quem ainda não escolheu.
export const PLAQUINHA_EXEMPLO = PLAQUINHAS.find((p) => p.nome === "Formatura Morena")!;
export const BALAO_EXEMPLO = BALOES.find((b) => b.nome === "Com Carinho")!;

const semAcento = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// Busca pelo nome: ignora acento e maiúscula e exige todas as palavras do termo, em
// qualquer ordem. Pedaço de palavra já vale, para a grade filtrar enquanto se digita.
// Termo vazio devolve tudo.
export function buscarAdicionais<T extends string>(
  termo: string,
  itens: readonly Adicional<T>[],
): Adicional<T>[] {
  const palavras = semAcento(termo).split(/\s+/).filter(Boolean);
  return itens.filter((item) => {
    const nome = semAcento(item.nome);
    return palavras.every((palavra) => nome.includes(palavra));
  });
}
