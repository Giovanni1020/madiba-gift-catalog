import React from "react";
import type { Adicional } from "../data/adicionais";
import "./BotaoDeAdicional.css";

interface Props {
  rotulo: "plaquinha" | "balão";
  escolhido: Adicional | null;
  exemplo: Adicional; // miniatura de quem ainda não escolheu
  total: number;
  onAbrir: () => void;
}

// Abre a escolha de plaquinha ou balão. A escolha muda o texto junto com a cor,
// para a cor nunca ser o único sinal.
const BotaoDeAdicional = React.forwardRef<HTMLButtonElement, Props>(
  ({ rotulo, escolhido, exemplo, total, onAbrir }, ref) => {
    const foto = escolhido ?? exemplo;
    const classes = [
      "botao-adicional",
      rotulo === "balão" && "botao-adicional--balao",
      escolhido && "botao-adicional--escolhido",
    ]
      .filter(Boolean)
      .join(" ");
    const titulo = rotulo === "balão" ? "Balão" : "Plaquinha";

    return (
      <button
        ref={ref}
        type="button"
        className={classes}
        onClick={onAbrir}
        // Sem escolha, o nome acessível é o próprio texto visível.
        aria-label={
          escolhido ? `${titulo}: ${escolhido.nome}. Trocar ou tirar` : undefined
        }
      >
        <span className="botao-adicional__texto">
          <span className="botao-adicional__titulo">
            {escolhido ? `✓ ${escolhido.nome}` : `Adicionar ${rotulo}`}
          </span>{" "}
          <span className="botao-adicional__detalhe">
            {escolhido ? "Trocar ou tirar" : `Ver os ${total} modelos`}
          </span>
        </span>
        {/* `loading` antes de `src`: o React grava os atributos nesta ordem, e
            Safari e Firefox ignoram o lazy que chega depois do `src`. */}
        <img
          loading="lazy"
          width={72}
          height={72}
          className={
            foto.inteira
              ? "botao-adicional__foto botao-adicional__foto--inteira"
              : "botao-adicional__foto"
          }
          src={foto.imagem}
          alt=""
        />
      </button>
    );
  },
);

export default BotaoDeAdicional;
