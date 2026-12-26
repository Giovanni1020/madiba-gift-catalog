import { useCallback, useEffect, useState } from "react";

// Consentimento de rastreamento (LGPD, opt-in). Persistido em localStorage —
// mesma família de decisão do ADR-0002 (PII/preferências só com opt-in).
//
// Três situações distintas, para o banner não piscar e nada carregar cedo demais:
// - `"unread"`: ainda não lemos o localStorage. É o estado do HTML do servidor e do
//   primeiro render no navegador, que precisam ser idênticos (hidratação, achado F9).
// - `null`: lemos, e a pessoa ainda não decidiu (só aqui o banner aparece).
// - `"granted"` / `"denied"`: a decisão da pessoa.

export type ConsentState = "granted" | "denied";
export type ConsentStatus = ConsentState | null | "unread";

const KEY = "madiba:consent:analytics";

function read(): ConsentState | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null; // localStorage indisponível (ex.: modo privado) → trata como indeciso
  }
}

export function useConsent() {
  const [consent, setConsent] = useState<ConsentStatus>("unread");

  // Efeito só roda no navegador, depois da montagem: nunca no servidor.
  useEffect(() => {
    setConsent(read());
  }, []);

  const decide = useCallback((state: ConsentState) => {
    try {
      localStorage.setItem(KEY, state);
    } catch {
      /* sem persistência: ainda aplicamos a decisão nesta sessão */
    }
    setConsent(state);
  }, []);

  const accept = useCallback(() => decide("granted"), [decide]);
  const reject = useCallback(() => decide("denied"), [decide]);

  return { consent, accept, reject };
}
