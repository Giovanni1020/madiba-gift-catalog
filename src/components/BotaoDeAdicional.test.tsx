import { test, expect } from "@jest/globals";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import {
  BALAO_EXEMPLO,
  BALOES,
  PLAQUINHA_EXEMPLO,
  PLAQUINHAS,
} from "../data/adicionais";
import BotaoDeAdicional from "./BotaoDeAdicional";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function montar(props: Partial<React.ComponentProps<typeof BotaoDeAdicional>> = {}) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const ref = React.createRef<HTMLButtonElement>();
  act(() => {
    root.render(
      <BotaoDeAdicional
        ref={ref}
        rotulo="plaquinha"
        escolhido={null}
        exemplo={PLAQUINHA_EXEMPLO}
        total={PLAQUINHAS.length}
        onAbrir={() => {}}
        {...props}
      />,
    );
  });
  return {
    ref,
    botao: container.querySelector("button")!,
    foto: container.querySelector("img")!,
    fechar: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

test("sem escolha mostra o texto de adicionar, o total e a foto do exemplo", () => {
  const b = montar();

  expect(b.botao.type).toBe("button");
  expect(b.botao.textContent).toBe(`Adicionar plaquinha Ver os ${PLAQUINHAS.length} modelos`);
  // Sem aria-label: o nome acessível é o texto visível.
  expect(b.botao.hasAttribute("aria-label")).toBe(false);
  expect(b.foto.getAttribute("src")).toBe(PLAQUINHA_EXEMPLO.imagem);
  expect(b.foto.getAttribute("alt")).toBe("");
  expect(b.foto.getAttribute("loading")).toBe("lazy");
  expect(b.foto.classList).toContain("botao-adicional__foto--inteira");

  b.fechar();
});

test("com escolha mostra o nome, a troca, a foto do item e o nome acessível", () => {
  const teAmo = PLAQUINHAS.find((p) => p.nome === "Te Amo")!;
  const b = montar({ escolhido: teAmo });

  expect(b.botao.textContent).toBe("✓ Te Amo Trocar ou tirar");
  expect(b.botao.getAttribute("aria-label")).toBe("Plaquinha: Te Amo. Trocar ou tirar");
  expect(b.botao.classList).toContain("botao-adicional--escolhido");
  expect(b.foto.getAttribute("src")).toBe(teAmo.imagem);
  expect(b.foto.classList).not.toContain("botao-adicional__foto--inteira");

  b.fechar();
});

test("a miniatura recebe o loading antes do src, para o lazy valer no Safari e no Firefox", () => {
  const b = montar();

  const atributos = b.foto.getAttributeNames();
  expect(atributos).toContain("loading");
  expect(atributos.indexOf("loading")).toBeLessThan(atributos.indexOf("src"));

  b.fechar();
});

test("tocar chama onAbrir e o ref aponta para o botão", () => {
  let aberturas = 0;
  const b = montar({ onAbrir: () => aberturas++ });

  expect(b.ref.current).toBe(b.botao);
  act(() => b.botao.click());
  expect(aberturas).toBe(1);

  b.fechar();
});

test("o balão recebe a classe do enquadramento dele", () => {
  const b = montar({ rotulo: "balão", exemplo: BALAO_EXEMPLO, total: BALOES.length });

  expect(b.botao.classList).toContain("botao-adicional--balao");
  expect(b.botao.textContent).toContain("Adicionar balão");

  b.fechar();
});
