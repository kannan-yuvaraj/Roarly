"use client";

import { useCallback, useMemo, useState, createContext, useContext, useRef, type ReactNode } from "react";

interface ToastItem {
  id: number;
  leaving?: boolean;
  message: string;
  action?: { label: string; onClick: () => void };
}

interface ToastContextValue {
  toast: (message: string, action?: ToastItem["action"]) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DURATION_MS = 6000;
const EXIT_MS = 180;
// A toast with an action (Undo) never times out: the reviewer must get to
// click it (WCAG 2.2.1). Oldest are dropped past this many.
const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    // Mark it first so it can animate out, then drop it.
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), EXIT_MS);
  }, []);

  const toast = useCallback((message: string, action?: ToastItem["action"]) => {
    const id = ++nextId.current;
    setItems((prev) => [...prev, { id, message, action }].slice(-MAX_VISIBLE));
    if (!action) setTimeout(() => dismiss(id), DURATION_MS);
  }, [dismiss]);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 lg:bottom-12"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto flex max-w-xl items-center gap-3 rounded bg-[#17262b] px-4 py-3 text-sm font-semibold text-white shadow-2xl ring-1 ring-white/20 ${
              item.leaving ? "toast-out" : "toast-in"
            }`}
          >
            <span>{item.message}</span>
            {item.action && (
              <button
                type="button"
                onClick={() => {
                  item.action!.onClick();
                  dismiss(item.id);
                }}
                className="shrink-0 border-2 border-current px-2.5 py-1 font-bold"
              >
                {item.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              className="shrink-0 rounded-md px-1.5 text-white/80 hover:text-white"
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
