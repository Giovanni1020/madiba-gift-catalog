import { test, expect, beforeEach, afterEach } from "@jest/globals";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import App from "../App";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import { ToastProvider } from "../context/ToastContext";
import { PRODUCTS, type Product } from "../data/products";
import ExtrasDialog from "./ExtrasDialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cesta: Product = {
  id: 9001,
  slug: "cesta-de-teste",
  name: "Cesta de teste",
  description: "",
  price: 10000,
  category: "cestas",
  image: "/images/teste.jpg",
  exclusiveExtras: true, // balão OU plaquinha
};

const EXEMPLO_PLAQUINHA = "/images/tag-formatura-morena.jpeg";
const EXEMPLO_BALAO = "/images/balao_com_carinho.jpeg";

// O jsdom guarda o histórico entre os testes: cada um parte de uma entrada nova,
// com o diálogo aberto por cima, como o App deixa.
beforeEach(() => {
  window.history.pushState(null, "", "/");
  window.history.pushState({ overlay: true, rota: "do-next" }, "");
});

const desmontagens: (() => void)[] = [];
afterEach(() => desmontagens.splice(0).forEach((desmontar) => desmontar()));

function montar(arvore: React.ReactNode) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(arvore));
  desmontagens.push(() => {
    act(() => root.unmount());
    container.remove();
  });

  const botao = (nome: "Plaquinha" | "Balão") =>
    Array.from(container.querySelectorAll(".bed__section"))
      .find((s) => s.querySelector("h3")!.textContent === nome)!
      .querySelector<HTMLButtonElement>(".botao-adicional")!;
  const popup = () => container.querySelector("dialog");
  const fichas = () => Array.from(container.querySelectorAll<HTMLButtonElement>(".seletor__ficha"));
  const nome = (ficha: Element) => ficha.querySelector(".seletor__nome")!.textContent!;
  const clicar = (alvo: Element) => act(() => (alvo as HTMLElement).click());

  return {
    container,
    botao,
    popup,
    clicar,
    nomes: () => fichas().map(nome),
    miniatura: (qual: "Plaquinha" | "Balão") =>
      botao(qual).querySelector("img")!.getAttribute("src"),
    escolher: (qual: "Plaquinha" | "Balão", modelo: string) => {
      clicar(botao(qual));
      clicar(fichas().find((f) => nome(f) === modelo)!);
    },
    tag: () => container.querySelector<HTMLInputElement>("input[type=checkbox]")!,
    aviso: () => container.querySelector("[role=status]")!.textContent,
    total: () => container.querySelector(".bed__summary-total")!.textContent!.replace(/\s/g, " "),
  };
}

function abrirDialogo() {
  const chamadas = { dispensou: 0, trocou: 0 };
  const vizinho = { ...cesta, id: 9002, name: "Vizinho" };
  const d = montar(
    <HojeProvider>
      <CartProvider>
        <ToastProvider>
          <ExtrasDialog
            product={cesta}
            prevProduct={vizinho}
            nextProduct={vizinho}
            onSelect={() => chamadas.trocou++}
            onClose={() => {}}
            onDismiss={() => chamadas.dispensou++}
          />
        </ToastProvider>
      </CartProvider>
    </HojeProvider>,
  );
  return { ...d, chamadas };
}

const teclar = (key: string) =>
  act(() => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

// O `history.back()` é assíncrono: dá tempo de toda volta pedida acontecer.
const assentar = () => act(() => new Promise<void>((pronto) => setTimeout(pronto, 50)));
const voltarDoCelular = () => {
  window.history.back();
  return assentar();
};

test("as 5 plaquinhas ilustradas abrem a lista, e escolher uma mostra a imagem dela", () => {
  const d = abrirDialogo();

  d.clicar(d.botao("Plaquinha"));
  expect(d.nomes().slice(0, 6)).toEqual([
    "Sem plaquinha",
    "Bailarina Loira",
    "Bailarina Morena",
    "Formatura Loira",
    "Formatura Morena",
    "Formatura ABC",
  ]);
  expect(d.popup()!.querySelector("input")).not.toBeNull();
  d.clicar(d.popup()!.querySelector(".seletor__fechar")!);

  d.escolher("Plaquinha", "Formatura ABC");
  expect(d.popup()).toBeNull();
  expect(d.botao("Plaquinha").textContent).toContain("✓ Formatura ABC");
  expect(d.miniatura("Plaquinha")).toBe("/images/tag-abc.jpeg");
});

test("o popup do balão tem os 4 modelos e não tem busca", () => {
  const d = abrirDialogo();

  d.clicar(d.botao("Balão"));
  expect(d.nomes()).toEqual([
    "Sem balão",
    "Te Amo",
    "Com Carinho",
    "Parabéns (Rosa)",
    "Parabéns (Verm.)",
  ]);
  expect(d.popup()!.querySelector("input")).toBeNull();
});

test("tag personalizada e plaquinha comum se substituem, com aviso", () => {
  const d = abrirDialogo();

  d.escolher("Plaquinha", "Bailarina Morena");
  expect(d.aviso()).toBe("");

  d.clicar(d.tag());
  expect(d.tag().checked).toBe(true);
  expect(d.miniatura("Plaquinha")).toBe(EXEMPLO_PLAQUINHA);
  expect(d.botao("Plaquinha").textContent).toContain("Adicionar plaquinha");
  expect(d.aviso()).toContain('Plaquinha "Bailarina Morena" removida');

  d.escolher("Plaquinha", "Formatura Loira");
  expect(d.tag().checked).toBe(false);
  expect(d.botao("Plaquinha").textContent).toContain("✓ Formatura Loira");
  expect(d.aviso()).toContain("Tag personalizada removida");
});

test("em cesta exclusiva, balão não fica junto com tag personalizada nem com plaquinha", () => {
  const d = abrirDialogo();

  d.escolher("Balão", "Te Amo");
  expect(d.miniatura("Balão")).toBe("/images/balao_te_amo.jpeg");
  d.clicar(d.tag());
  expect(d.miniatura("Balão")).toBe(EXEMPLO_BALAO);

  d.escolher("Balão", "Te Amo");
  expect(d.tag().checked).toBe(false);

  d.escolher("Plaquinha", "Amor");
  expect(d.miniatura("Balão")).toBe(EXEMPLO_BALAO);

  d.escolher("Balão", "Te Amo");
  expect(d.miniatura("Plaquinha")).toBe(EXEMPLO_PLAQUINHA);
});

test("antes de abrir, a única foto de plaquinha na página é a do exemplo", () => {
  const d = abrirDialogo();
  const fotos = () =>
    Array.from(d.container.querySelectorAll("img"))
      .map((img) => img.getAttribute("src")!)
      .filter((src) => /plaquinha|\/tag-(?!custom)/.test(src));

  expect(fotos()).toEqual([EXEMPLO_PLAQUINHA]);
  d.clicar(d.botao("Plaquinha"));
  expect(fotos().length).toBeGreaterThan(20);
});

test("as fotos de referência reservam espaço e recebem o loading antes do src", () => {
  const d = abrirDialogo();

  const fotos = Array.from(d.container.querySelectorAll(".bed__ref-img"));
  expect(fotos.length).toBeGreaterThan(0);
  for (const foto of fotos) {
    const atributos = foto.getAttributeNames();
    expect(atributos).toEqual(expect.arrayContaining(["loading", "width", "height"]));
    expect(atributos.indexOf("loading")).toBeLessThan(atributos.indexOf("src"));
  }
});

test('"Sem plaquinha" devolve o exemplo e tira o valor do total', () => {
  const d = abrirDialogo();
  const semNada = d.total();

  d.escolher("Plaquinha", "Amor");
  expect(d.miniatura("Plaquinha")).toBe("/images/plaquinha-amor.jpeg");
  expect(d.total()).not.toBe(semNada);

  d.escolher("Plaquinha", "Sem plaquinha");
  expect(d.miniatura("Plaquinha")).toBe(EXEMPLO_PLAQUINHA);
  expect(d.total()).toBe(semNada);
});

// Conta os pedidos de volta: o jsdom junta dois `back()` seguidos num só, o navegador não.
function contarVoltas() {
  let pedidos = 0;
  window.history.back = () => {
    pedidos++;
    History.prototype.back.call(window.history);
  };
  desmontagens.push(() => delete (window.history as Partial<History>).back);
  return () => pedidos;
}

const camadas = {
  plaquinha: { quemAbre: '[class="botao-adicional"]', dentro: ".seletor__titulo" },
  balão: { quemAbre: ".botao-adicional--balao", dentro: ".seletor__titulo" },
  zoom: { quemAbre: ".bed__img-btn", dentro: ".lightbox__img" },
};

test.each(Object.entries(camadas))(
  "%s aberto: Esc e \"voltar\" fecham só ele, ←/→ não trocam de produto e o foco volta",
  async (_, { quemAbre, dentro }) => {
    const d = abrirDialogo();
    const quemAbriu = d.container.querySelector(quemAbre)!;
    const aberto = () => d.container.querySelector(dentro) !== null;

    d.clicar(quemAbriu);
    teclar("ArrowLeft");
    teclar("ArrowRight");
    expect(d.chamadas.trocou).toBe(0);
    d.clicar(d.container.querySelector(dentro)!); // sobe pela árvore do React
    expect(aberto()).toBe(true);

    teclar("Escape");
    expect(aberto()).toBe(false);
    expect(document.activeElement).toBe(quemAbriu);
    await assentar();

    d.clicar(quemAbriu);
    expect(aberto()).toBe(true);
    (document.activeElement as HTMLElement).blur();
    await voltarDoCelular();
    expect(aberto()).toBe(false);
    expect(document.activeElement).toBe(quemAbriu);

    expect(d.chamadas).toEqual({ dispensou: 0, trocou: 0 });
    teclar("ArrowRight");
    teclar("Escape");
    expect(d.chamadas).toEqual({ dispensou: 1, trocou: 1 });
  },
);

test("abrir preserva o estado do histórico, e fechar duas vezes volta uma entrada só", async () => {
  const d = abrirDialogo();
  const antes = window.history.state;
  const voltas = contarVoltas();

  d.clicar(d.botao("Plaquinha"));
  expect(window.history.state).toEqual({ ...antes, camada: true });

  // Sem re-renderizar entre os dois toques, os dois chegam a `onFechar`.
  act(() => {
    const fechar = d.popup()!.querySelector<HTMLButtonElement>(".seletor__fechar")!;
    fechar.click();
    fechar.click();
  });
  expect(d.popup()).toBeNull();
  await assentar();
  expect(window.history.state).toEqual(antes);
  expect(voltas()).toBe(1);
});

test("no App, o primeiro \"voltar\" fecha o popup e o segundo fecha o produto", async () => {
  const produto = PRODUCTS.find((p) => !p.hidePlaquinha)!;
  window.history.replaceState(null, "", `/?item=${produto.id}`);
  const d = montar(<App />);

  d.clicar(d.botao("Plaquinha"));
  await voltarDoCelular();
  expect(d.popup()).toBeNull();
  expect(d.container.querySelector(".bed")).not.toBeNull();

  await voltarDoCelular();
  expect(d.container.querySelector(".bed")).toBeNull();
});

test("recarregar com uma camada aberta volta uma entrada só, e o primeiro X fecha o produto", async () => {
  const produto = PRODUCTS.find((p) => !p.hidePlaquinha)!;
  const url = `/?item=${produto.id}`;
  window.history.replaceState({ overlay: true }, "", url);
  window.history.pushState({ overlay: true, camada: true }, "", url);
  const voltas = contarVoltas();
  const d = montar(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );

  await assentar();
  expect(voltas()).toBe(1);
  expect(window.history.state).toEqual({ overlay: true });
  expect(d.container.querySelector(".bed")).not.toBeNull();

  d.clicar(d.container.querySelector(".bed__close")!);
  await assentar();
  expect(d.container.querySelector(".bed")).toBeNull();
});
