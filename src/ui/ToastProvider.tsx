import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useT } from "../i18n";
import { Toast } from "./Toast";

export type ToastApi = {
  /** Shows `message` (an i18n key) for a few seconds. */
  show(message: string): void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const v = useContext(ToastContext);
  if (!v) throw new Error("useToast must be used inside <ToastProvider>");
  return v;
}

/** Minimal toast host. `apiRef` lets code outside the tree (e.g. an onError prop) show toasts. */
export function ToastProvider({
  children,
  apiRef,
  duration = 3000,
}: {
  children: ReactNode;
  apiRef?: RefObject<ToastApi | null>;
  duration?: number;
}) {
  const t = useT();
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback(
    (m: string) => {
      clearTimeout(timer.current);
      setMessage(m);
      timer.current = setTimeout(() => setMessage(null), duration);
    },
    [duration],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  const api = useMemo(() => ({ show }), [show]);
  useEffect(() => {
    if (!apiRef) return;
    apiRef.current = api;
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, api]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      {message && <Toast message={t(message)} />}
    </ToastContext.Provider>
  );
}
