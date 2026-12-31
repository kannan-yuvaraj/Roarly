"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";

/** How the interface itself reads. Kept on this device only. */
export interface Comfort {
  motion: "system" | "calm";
  textSize: 100 | 112 | 125;
  spacing: "normal" | "relaxed";
}

const DEFAULT_COMFORT: Comfort = { motion: "system", textSize: 100, spacing: "normal" };

// The original product's key, kept so existing reviewers keep their theme.
const THEME_KEY = "rawrs-theme";
const COMFORT_KEY = "roarly-comfort";

// The <html> attributes are the store: the no-flash script writes them before
// first paint and React only reads them, so the server render (which cannot
// know the theme) never disagrees with the browser during hydration.
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function save(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked or full; the choice still applies to this visit.
  }
}

const readTheme = (): ThemeMode => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const readComfort = () => document.documentElement.dataset.comfort ?? "";

function applyComfort(comfort: Comfort) {
  const root = document.documentElement;
  root.dataset.comfort = JSON.stringify(comfort);
  root.dataset.motion = comfort.motion;
  root.dataset.spacing = comfort.spacing;
  root.style.setProperty("--text-scale", `${comfort.textSize}%`);
}

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  comfort: Comfort;
  setComfort: (patch: Partial<Comfort>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore<ThemeMode>(subscribe, readTheme, () => "dark");
  const rawComfort = useSyncExternalStore(subscribe, readComfort, () => "");
  const comfort = useMemo<Comfort>(
    () => (rawComfort ? { ...DEFAULT_COMFORT, ...JSON.parse(rawComfort) } : DEFAULT_COMFORT),
    [rawComfort]
  );

  const toggleTheme = useCallback(() => {
    const next = readTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    save(THEME_KEY, next);
    listeners.forEach((notify) => notify());
  }, []);

  const setComfort = useCallback(
    (patch: Partial<Comfort>) => {
      const next = { ...comfort, ...patch };
      applyComfort(next);
      save(COMFORT_KEY, JSON.stringify(next));
      listeners.forEach((notify) => notify());
    },
    [comfort]
  );

  const value = useMemo(() => ({ theme, toggleTheme, comfort, setComfort }), [theme, toggleTheme, comfort, setComfort]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

// Inlined into <head> as a blocking script so theme and comfort settings apply
// before first paint. Static string, no user input — safe to inject verbatim;
// stored values are checked against what each setting allows.
export const NO_FLASH_THEME_SCRIPT = `
(function () {
  var root = document.documentElement;
  try {
    var stored = window.localStorage.getItem(${JSON.stringify(THEME_KEY)});
    root.setAttribute("data-theme", stored === "light" || stored === "dark"
      ? stored
      : (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));
    var c = JSON.parse(window.localStorage.getItem(${JSON.stringify(COMFORT_KEY)}) || "null");
    if (c) {
      var comfort = {
        motion: c.motion === "calm" ? "calm" : "system",
        textSize: [100, 112, 125].indexOf(c.textSize) >= 0 ? c.textSize : 100,
        spacing: c.spacing === "relaxed" ? "relaxed" : "normal"
      };
      root.setAttribute("data-comfort", JSON.stringify(comfort));
      root.setAttribute("data-motion", comfort.motion);
      root.setAttribute("data-spacing", comfort.spacing);
      root.style.setProperty("--text-scale", comfort.textSize + "%");
    }
  } catch (e) {
    if (!root.getAttribute("data-theme")) root.setAttribute("data-theme", "light");
  }
})();
`;
