import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import { ToastProvider, useToast } from "./ToastContext";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let showToast: ReturnType<typeof useToast>["showToast"];

function Sonda() {
  showToast = useToast().showToast;
  return null;
}

const regiao = () => container.querySelector('[aria-live="polite"]');
const toast = () => container.querySelector(".toast");
const icone = () => container.querySelector(".toast__icon");
const mostrar = (...args: Parameters<typeof showToast>) =>
  act(() => showToast(...args));
const passar = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => {
  jest.useFakeTimers();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <ToastProvider>
        <Sonda />
      </ToastProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

test("o tipo padrão é sucesso, com o ícone de visto", () => {
  mostrar("Adicionado ao carrinho");
  expect(toast()?.classList.contains("toast--sucesso")).toBe(true);
  expect(toast()?.classList.contains("toast--aviso")).toBe(false);
  expect(icone()?.textContent).toBe("✓");
  expect(icone()?.getAttribute("aria-hidden")).toBe("true");
});

test("o aviso sai com exclamação e com a classe de tipo que o CSS usa", () => {
  mostrar("Seu carrinho está cheio.", "aviso");
  expect(toast()?.classList.contains("toast--aviso")).toBe(true);
  expect(icone()?.textContent).toBe("!");
  expect(icone()?.getAttribute("aria-hidden")).toBe("true");
});

test("o aviso leva a região para o topo e o sucesso a deixa embaixo", () => {
  const noTopo = () => regiao()?.classList.contains("toast-viewport--topo");

  mostrar("Adicionado ao carrinho");
  expect(noTopo()).toBe(false);

  mostrar("Seu carrinho está cheio.", "aviso");
  expect(noTopo()).toBe(true);

  mostrar("Adicionado ao carrinho");
  expect(noTopo()).toBe(false);
});

test("a região aria-live fica montada antes, durante e depois do toast", () => {
  const antes = regiao();
  expect(antes).not.toBeNull();
  expect(toast()).toBeNull();

  mostrar("Seu carrinho está cheio.", "aviso");
  expect(regiao()).toBe(antes);
  expect(antes?.contains(toast())).toBe(true);
  expect(container.querySelectorAll("[aria-live]")).toHaveLength(1);

  passar(8000);
  expect(toast()).toBeNull();
  expect(regiao()).toBe(antes);
});

test("o sucesso some em 5 segundos e o aviso em 8", () => {
  mostrar("Adicionado ao carrinho");
  passar(4999);
  expect(toast()).not.toBeNull();
  passar(1);
  expect(toast()).toBeNull();

  mostrar("Seu carrinho está cheio.", "aviso");
  passar(7999);
  expect(toast()).not.toBeNull();
  passar(1);
  expect(toast()).toBeNull();
});

test("dois avisos iguais seguidos reaparecem e recontam o tempo", () => {
  mostrar("Seu carrinho está cheio.", "aviso");
  const primeiro = toast();
  passar(6000);

  mostrar("Seu carrinho está cheio.", "aviso");
  expect(toast()).not.toBe(primeiro);

  passar(7999);
  expect(toast()).not.toBeNull();
  passar(1);
  expect(toast()).toBeNull();
});
