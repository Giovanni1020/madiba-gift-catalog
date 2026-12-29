/** @jest-environment node */
import { renderToString } from "react-dom/server";
import { test, expect } from "@jest/globals";
import Checkout from "./Checkout";
import { CartProvider } from "../context/CartContext";
import { HojeProvider } from "../context/HojeContext";
import type { CheckoutForm } from "../hooks/useCheckoutForm";

// HTML do servidor (SSG): o relógio ali é o do dia da build, então nenhuma data
// calculada pode ir para o min/max. A hidratação não corrige atributo divergente.

const nada = () => {};

// Formulário já preenchido, com dados fictícios (o repo é público).
function formFalso(tipo: CheckoutForm["tipo"]): CheckoutForm {
  return {
    tipo, setTipo: nada,
    pagamento: "pix", setPagamento: nada,
    nome: "Cliente Teste", setNome: nada,
    telefone: "00000000000", setTelefone: nada,
    complemento: "", setComplemento: nada,
    cidade: "Cidade Teste", setCidade: nada,
    rua: "Rua Teste", setRua: nada,
    numero: "0", setNumero: nada,
    bairro: "Bairro Teste", setBairro: nada,
    recebe: "Pessoa Teste", setRecebe: nada,
    data: "2027-01-20", setData: nada,
    horario: "15h às 16h30", setHorario: nada,
    telefoneOk: true,
    valido: true,
    build: () => null, // o servidor não envia pedido
  };
}

test.each(["entrega", "retirada"] as const)(
  "%s: o HTML do servidor não traz min nem max no campo de data",
  (tipo) => {
    const html = renderToString(
      <HojeProvider>
        <CartProvider>
          <Checkout form={formFalso(tipo)} onClose={nada} onSent={nada} />
        </CartProvider>
      </HojeProvider>,
    );
    const input = html.match(/<input[^>]*type="date"[^>]*>/)?.[0];
    expect(input).toBeDefined();
    expect(input).not.toMatch(/\s(min|max)=/);
  },
);
