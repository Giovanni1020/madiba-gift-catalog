import React, { useEffect, useRef, useState } from "react";
import { buscarAdicionais, type Adicional } from "../data/adicionais";
import "./SeletorDeAdicional.css";

interface Props<T extends string> {
  titulo: string;
  textoSemEscolha: string;
  itens: readonly Adicional<T>[];
  escolhido: T | null;
  comBusca?: boolean;
  onEscolher: (nome: T | null) => void;
  onFechar: () => void;
}

// iOS anterior a 15.4 (e o jsdom) conhece a tag, mas não os métodos.
const temModal = (dialogo: HTMLDialogElement) =>
  typeof dialogo.showModal === "function" && typeof dialogo.close === "function";

/**
 * Popup com a grade de plaquinhas ou balões. Só é montado enquanto está aberto.
 * Todo jeito de fechar passa por `fechar`, e `onFechar` sai do evento `close`,
 * por onde também chegam o Esc e o "voltar" do Chrome no Android.
 */
export default function SeletorDeAdicional<T extends string>({
  titulo,
  textoSemEscolha,
  itens,
  escolhido,
  comBusca = false,
  onEscolher,
  onFechar,
}: Props<T>) {
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const apertouForaRef = useRef(false);
  const [termo, setTermo] = useState("");
  const visiveis = comBusca ? buscarAdicionais(termo, itens) : itens;

  const fechar = () => {
    const dialogo = dialogoRef.current!;
    if (temModal(dialogo)) dialogo.close();
    else onFechar();
  };

  // Sem `close()` na limpeza: no StrictMode ela fecharia o popup recém-aberto.
  useEffect(() => {
    const dialogo = dialogoRef.current!;
    if (!temModal(dialogo)) dialogo.setAttribute("open", "");
    else if (!dialogo.open) dialogo.showModal();
    // Só com mouse: no toque o teclado cobriria a grade.
    if (window.matchMedia?.("(pointer: fine)").matches) buscaRef.current?.focus();
  }, []);

  // O Esc é só do popup: não pode chegar aos ouvintes de quem está por baixo.
  // Com `showModal`, o navegador fecha sozinho; sem ele, fechamos aqui.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (!temModal(dialogoRef.current!)) onFechar();
    };
    window.addEventListener("keydown", aoTeclar, true);
    return () => window.removeEventListener("keydown", aoTeclar, true);
  }, [onFechar]);

  const escolher = (nome: T | null) => {
    onEscolher(nome);
    fechar();
  };

  return (
    <dialog
      ref={dialogoRef}
      className="seletor"
      aria-label={titulo}
      onClose={onFechar}
      // O diálogo ocupa a tela toda; clique nele mesmo é clique fora do cartão. Só
      // vale se começou fora: arrastar para selecionar o texto da busca e soltar
      // fora do cartão também gera um clique no diálogo.
      onMouseDown={(e) => {
        apertouForaRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && apertouForaRef.current) fechar();
      }}
    >
      <div className={`seletor__cartao${comBusca ? "" : " seletor__cartao--compacto"}`}>
        <div className="seletor__topo">
          <h2 className="seletor__titulo">{titulo}</h2>
          <button type="button" className="seletor__fechar" onClick={fechar} aria-label="Fechar">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M1 1l14 14M15 1L1 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {comBusca && (
          <label className="seletor__busca">
            <span className="seletor__busca-rotulo">Buscar pelo nome</span>
            <input
              ref={buscaRef}
              type="search"
              className="seletor__campo"
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
            />
          </label>
        )}

        <div className="seletor__rolagem">
          <ul className="seletor__grade">
            <li>
              <button type="button" className="seletor__ficha" onClick={() => escolher(null)}>
                <span className="seletor__foto seletor__foto--vazia" aria-hidden="true">
                  ✕
                </span>
                <span className="seletor__nome">{textoSemEscolha}</span>
              </button>
            </li>
            {visiveis.map((item) => {
              const ativo = item.nome === escolhido;
              return (
                <li key={item.nome}>
                  <button
                    type="button"
                    className={`seletor__ficha${ativo ? " seletor__ficha--ativa" : ""}`}
                    aria-current={ativo ? "true" : undefined}
                    onClick={() => escolher(item.nome)}
                  >
                    {/* `loading` antes de `src`: o React grava os atributos nesta ordem, e
                        Safari e Firefox ignoram o lazy que chega depois do `src`. */}
                    <img
                      className={`seletor__foto${item.inteira ? " seletor__foto--inteira" : ""}`}
                      loading="lazy"
                      decoding="async"
                      width={312}
                      height={312}
                      src={item.imagem}
                      alt=""
                    />
                    <span className="seletor__nome">{item.nome}</span>
                    {ativo && (
                      <span className="seletor__marca" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {visiveis.length === 0 && (
            <p className="seletor__vazio" role="status">
              Nenhum modelo com esse nome.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
