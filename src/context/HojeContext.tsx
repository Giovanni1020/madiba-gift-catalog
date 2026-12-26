import React, {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { todayISO } from "../data/products";

// Ponto ÚNICO de leitura do "hoje" (ADR-0009, adendo 3, B): quem mostra e quem
// cobra a promoção usam a mesma data. `null` = ainda não há data (HTML do
// servidor e hidratação), e sem data não há promoção.

// `undefined` = fora do provider; `null` é valor válido, por isso não serve aqui.
const HojeContext = createContext<string | null | undefined>(undefined);

// A data fica GUARDADA, em vez de sair de um todayISO() a cada getSnapshot: o
// React chama getSnapshot em todo render, e a data viraria à meia-noite no meio
// do uso. Só o visibilitychange a troca.
function criarRelogio() {
  let hoje: string | undefined;
  return {
    getSnapshot: () => (hoje ??= todayISO()),
    subscribe: (avisar: () => void) => {
      const reler = () => {
        // O evento também dispara ao SAIR da aba; só a volta interessa.
        if (document.visibilityState === "hidden") return;
        hoje = todayISO();
        avisar();
      };
      document.addEventListener("visibilitychange", reler);
      return () => document.removeEventListener("visibilitychange", reler);
    },
  };
}

const semData = () => null;

export function HojeProvider({ children }: { children: React.ReactNode }) {
  // Um relógio por montagem, não por módulo: montar de novo lê a data de novo.
  const [relogio] = useState(criarRelogio);
  const hoje = useSyncExternalStore<string | null>(
    relogio.subscribe,
    relogio.getSnapshot,
    semData,
  );
  return <HojeContext.Provider value={hoje}>{children}</HojeContext.Provider>;
}

export function useHoje(): string | null {
  const hoje = useContext(HojeContext);
  if (hoje === undefined)
    throw new Error("useHoje deve ser usado dentro de <HojeProvider>");
  return hoje;
}
