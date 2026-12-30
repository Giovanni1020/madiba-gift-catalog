import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Toast, { ToastData, ToastTipo } from "../components/Toast";

interface ToastContextValue {
  // Mostra um toast transitório. `tipo` é "sucesso" se omitido; `durationMs`
  // troca o tempo de auto-dismiss padrão do tipo.
  showToast: (message: string, tipo?: ToastTipo, durationMs?: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

// O aviso fica mais tempo: o texto é comprido e pede uma ação da pessoa.
const DURACAO_PADRAO: Record<ToastTipo, number> = {
  sucesso: 5000,
  aviso: 8000,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const seq = useRef(0);

  const dismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (
      message: string,
      tipo: ToastTipo = "sucesso",
      durationMs = DURACAO_PADRAO[tipo],
    ) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      seq.current += 1;
      setToast({ id: seq.current, message, tipo });
      timerRef.current = setTimeout(() => setToast(null), durationMs);
    },
    [],
  );

  // Garante que nenhum timer fique pendente ao desmontar o provider.
  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Toast toast={toast} onClose={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast deve ser usado dentro de <ToastProvider>");
  return ctx;
}
