import { act } from "react";
import { createRoot, hydrateRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import { HojeProvider, useHoje } from "./HojeContext";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
// Todo valor que o consumidor recebeu, na ordem das renderizações.
let vistos: (string | null)[];

function Sonda() {
  const hoje = useHoje();
  vistos.push(hoje);
  return <p>{hoje}</p>;
}

// Elementos novos a cada chamada: provider e consumidor renderizam de verdade.
const arvore = () => (
  <HojeProvider>
    <Sonda />
  </HojeProvider>
);
const renderizar = () => act(() => root.render(arvore()));

function mudarVisibilidade(estado: "visible" | "hidden") {
  jest.spyOn(document, "visibilityState", "get").mockReturnValue(estado);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

const virarODia = () => jest.setSystemTime(new Date(2027, 0, 16, 0, 5));

beforeEach(() => {
  // 23h30 no horário LOCAL, a meia hora da virada do dia.
  jest.useFakeTimers().setSystemTime(new Date(2027, 0, 15, 23, 30));
  vistos = [];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test("no navegador a data já está certa na primeira renderização, sem passar por null", () => {
  renderizar();
  expect(vistos[0]).toBe("2027-01-15");
  expect(vistos).not.toContain(null);
});

test("na hidratação começa em null e logo depois vale a data do navegador", () => {
  const erroDeHidratacao = jest.fn();
  act(() => root.unmount()); // antes do innerHTML: o unmount esvazia o container
  container.innerHTML = "<p></p>"; // o que o servidor gera sem data
  act(() => {
    root = hydrateRoot(container, arvore(), {
      onRecoverableError: erroDeHidratacao,
    });
  });
  expect(erroDeHidratacao).not.toHaveBeenCalled();
  expect(vistos[0]).toBeNull();
  expect(container.textContent).toBe("2027-01-15");
});

test("virado o dia, a data só muda quando a aba volta ao primeiro plano", () => {
  renderizar();
  virarODia();

  const antes = vistos.length;
  renderizar();
  expect(vistos.length).toBeGreaterThan(antes); // renderizou mesmo de novo
  expect(container.textContent).toBe("2027-01-15");

  mudarVisibilidade("hidden");
  expect(container.textContent).toBe("2027-01-15");

  mudarVisibilidade("visible");
  expect(container.textContent).toBe("2027-01-16");
});

test("montar de novo lê a data de novo, sem herdar a da montagem anterior", () => {
  renderizar();
  act(() => root.unmount());
  virarODia();
  vistos = [];
  root = createRoot(container);
  renderizar();
  expect(vistos[0]).toBe("2027-01-16");
});
