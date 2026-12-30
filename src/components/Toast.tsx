import "./Toast.css";

export type ToastTipo = "sucesso" | "aviso";

export interface ToastData {
  id: number;
  message: string;
  tipo: ToastTipo;
}

interface Props {
  toast: ToastData | null;
  onClose: () => void;
}

// A região aria-live fica SEMPRE montada: o leitor de tela só anuncia a TROCA de
// conteúdo de uma região viva já existente. Montar a região junto da mensagem
// costuma "engolir" o anúncio. O `key` força re-animação quando a msg se repete.
// Pelo mesmo motivo, o aviso vai para o topo por uma classe nesta região, e não
// numa segunda.
export default function Toast({ toast, onClose }: Props) {
  const noTopo = toast?.tipo === "aviso";
  return (
    <div
      className={`toast-viewport${noTopo ? " toast-viewport--topo" : ""}`}
      role="status"
      aria-live="polite"
    >
      {toast && (
        <div className={`toast toast--${toast.tipo}`} key={toast.id}>
          <span className="toast__icon" aria-hidden="true">
            {toast.tipo === "aviso" ? "!" : "✓"}
          </span>
          <span className="toast__msg">{toast.message}</span>
          <button
            type="button"
            className="toast__close"
            onClick={onClose}
            aria-label="Fechar aviso"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
