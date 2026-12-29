import { test, expect } from "@jest/globals";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import SeletorDeAdicional from "./SeletorDeAdicional";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const itens = [
  { nome: "Amor", imagem: "/images/a.jpeg" },
  { nome: "Te Amo Mãe", imagem: "/images/b.jpeg" },
];

function abrir(comBusca = true) {
  const chamadas: { escolhas: (string | null)[]; fechou: number } = { escolhas: [], fechou: 0 };
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <React.StrictMode>
        <SeletorDeAdicional
          titulo="Plaquinha"
          textoSemEscolha="Sem plaquinha"
          itens={itens}
          escolhido="Amor"
          comBusca={comBusca}
          onEscolher={(nome) => chamadas.escolhas.push(nome)}
          onFechar={() => chamadas.fechou++}
        />
      </React.StrictMode>,
    );
  });
  const fichas = () => Array.from(container.querySelectorAll<HTMLButtonElement>(".seletor__ficha"));
  return {
    chamadas,
    container,
    fichas,
    nomes: () => fichas().map((f) => f.querySelector(".seletor__nome")!.textContent),
    clicar: (alvo: Element) =>
      act(() => {
        (alvo as HTMLElement).click();
      }),
    apertar: (alvo: Element) =>
      act(() => {
        alvo.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      }),
    buscar: (termo: string) =>
      act(() => {
        const campo = container.querySelector("input")!;
        // O React só percebe a mudança se o valor entrar pelo setter nativo.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo, termo);
        campo.dispatchEvent(new Event("input", { bubbles: true }));
      }),
    desmontar: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

test("a primeira ficha é a de tirar, inclusive buscando, e nunca fica marcada", () => {
  const p = abrir();
  expect(p.nomes()).toEqual(["Sem plaquinha", "Amor", "Te Amo Mãe"]);

  p.buscar("mae");
  expect(p.nomes()).toEqual(["Sem plaquinha", "Te Amo Mãe"]);

  p.buscar("zzz");
  expect(p.nomes()).toEqual(["Sem plaquinha"]);
  expect(p.container.textContent).toContain("Nenhum modelo com esse nome.");
  expect(p.fichas()[0].hasAttribute("aria-current")).toBe(false);

  p.clicar(p.fichas()[0]);
  expect(p.chamadas).toEqual({ escolhas: [null], fechou: 1 });
  p.desmontar();
});

test("a escolhida tem aria-current, e tocar escolhe e fecha uma vez", () => {
  const p = abrir();
  expect(p.fichas().map((f) => f.getAttribute("aria-current"))).toEqual([null, "true", null]);

  p.clicar(p.fichas()[2]);
  expect(p.chamadas).toEqual({ escolhas: ["Te Amo Mãe"], fechou: 1 });
  p.desmontar();
});

test("sem busca não há campo, e o cartão acompanha o conteúdo", () => {
  const p = abrir(false);
  expect(p.container.querySelector("input")).toBeNull();
  expect(p.container.querySelector(".seletor__cartao--compacto")).not.toBeNull();
  p.desmontar();

  const comBusca = abrir();
  expect(comBusca.container.querySelector(".seletor__cartao--compacto")).toBeNull();
  comBusca.desmontar();
});

test("sem showModal, Esc e clique fora fecham, e o Esc não vaza para a janela", () => {
  let vazou = 0;
  const ouvinte = () => vazou++;
  window.addEventListener("keydown", ouvinte);
  const p = abrir();

  act(() => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  });
  expect(p.chamadas.fechou).toBe(1);
  expect(vazou).toBe(0);

  const dialogo = p.container.querySelector("dialog")!;
  p.apertar(dialogo);
  p.clicar(dialogo);
  expect(p.chamadas.fechou).toBe(2);

  window.removeEventListener("keydown", ouvinte);
  p.desmontar();
});

test("apertar no campo de busca e soltar fora do cartão não fecha", () => {
  const p = abrir();

  // O navegador manda o clique para o ancestral comum, que é o diálogo.
  p.apertar(p.container.querySelector("input")!);
  p.clicar(p.container.querySelector("dialog")!);
  expect(p.chamadas.fechou).toBe(0);

  p.desmontar();
});

test("com showModal, abre uma vez só e onFechar sai do evento close", () => {
  const prototipo = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
  let aberturas = 0;
  prototipo.showModal = function (this: HTMLDialogElement) {
    aberturas++;
    this.setAttribute("open", "");
  };
  prototipo.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };

  const p = abrir();
  expect(aberturas).toBe(1);
  expect(p.chamadas.fechou).toBe(0);

  p.clicar(p.container.querySelector(".seletor__fechar")!);
  expect(p.chamadas.fechou).toBe(1);

  p.desmontar();
  delete prototipo.showModal;
  delete prototipo.close;
});

test("cada foto da grade recebe o loading antes do src, para o lazy valer no Safari e no Firefox", () => {
  const p = abrir();

  const fotos = Array.from(p.container.querySelectorAll("img"));
  expect(fotos).toHaveLength(itens.length);
  for (const foto of fotos) {
    const atributos = foto.getAttributeNames();
    expect(atributos).toContain("loading");
    expect(atributos.indexOf("loading")).toBeLessThan(atributos.indexOf("src"));
  }

  p.desmontar();
});
