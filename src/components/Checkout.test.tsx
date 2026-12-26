import { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { test, expect, beforeEach, afterEach, jest } from "@jest/globals";
import Checkout from "./Checkout";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import type { CheckoutForm } from "../hooks/useCheckoutForm";

// Sem isto o React avisa que o ambiente não suporta act(...).
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const nada = () => {};

// Formulário já preenchido e válido, com dados fictícios (o repo é público).
// 20/01/2027 é quarta-feira e cai dentro da janela de 30 dias do relógio fixo.
function formFalso(tipo: CheckoutForm["tipo"]): CheckoutForm {
  const cliente = { nome: "Cliente Teste", telefone: "00000000000" };
  const agenda = { data: "2027-01-20", horario: "15h às 16h30" };
  const endereco = {
    cidade: "Cidade Teste",
    rua: "Rua Teste",
    numero: "0",
    bairro: "Bairro Teste",
    complemento: "",
  };
  return {
    tipo, setTipo: nada,
    pagamento: "pix", setPagamento: nada,
    ...cliente, setNome: nada, setTelefone: nada,
    ...endereco, setCidade: nada, setRua: nada, setNumero: nada,
    setBairro: nada, setComplemento: nada,
    recebe: "Pessoa Teste", setRecebe: nada,
    ...agenda, setData: nada, setHorario: nada,
    telefoneOk: true,
    valido: true,
    build: () => ({
      cliente,
      entrega:
        tipo === "entrega"
          ? { tipo, endereco, recebe: "Pessoa Teste", ...agenda }
          : { tipo, ...agenda },
      pagamento: "pix",
    }),
  };
}

let container: HTMLDivElement;
let root: Root;

function montar(tipo: CheckoutForm["tipo"]) {
  act(() => {
    root.render(
      <HojeProvider>
        <CartProvider>
          <Checkout form={formFalso(tipo)} onClose={nada} onSent={nada} />
        </CartProvider>
      </HojeProvider>,
    );
  });
}

beforeEach(() => {
  // 23h30 no horário LOCAL: a oeste de Greenwich o UTC já virou o dia, então um
  // cálculo com toISOString daria a data errada aqui.
  jest.useFakeTimers().setSystemTime(new Date(2027, 0, 15, 23, 30));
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

test.each(["entrega", "retirada"] as const)(
  "%s: depois da montagem, a data vai de hoje (local) a 30 dias à frente",
  (tipo) => {
    montar(tipo);
    const input = container.querySelector<HTMLInputElement>(
      'input[type="date"]',
    );
    expect(input?.getAttribute("min")).toBe("2027-01-15");
    expect(input?.getAttribute("max")).toBe("2027-02-14");
  },
);

test("enviar abre o WhatsApp com noopener e mostra a confirmação", () => {
  // Com noopener o navegador devolve sempre null: o fluxo tem que seguir igual.
  const open = jest.spyOn(window, "open").mockImplementation(() => null);
  montar("entrega");

  act(() => {
    container
      .querySelector<HTMLButtonElement>('button[type="submit"]')
      ?.click();
  });

  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith(
    expect.stringContaining("https://wa.me/"),
    "_blank",
    "noopener",
  );
  expect(container.querySelector(".checkout-confirm")).not.toBeNull();
});
