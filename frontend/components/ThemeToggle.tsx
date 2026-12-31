"use client";

import type { MouseEvent } from "react";
import { transition } from "@/lib/motion";
import { useTheme } from "@/lib/theme/ThemeProvider";

export function ThemeToggle({ className = "border-border text-text-secondary hover:border-border-strong hover:text-text-primary" }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  // The new theme opens out from the button that was pressed.
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    transition(toggleTheme)?.ready.then(
      () =>
        document.documentElement.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
          { duration: 560, easing: "cubic-bezier(0.16, 1, 0.3, 1)", pseudoElement: "::view-transition-new(root)" }
        ),
      () => undefined
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${className}`}
    >
      <svg key={theme} viewBox="0 0 20 20" fill="currentColor" className="pop h-4 w-4" aria-hidden="true">
        {isDark ? (
          <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4.22 1.78a1 1 0 011.41 1.41l-.7.71a1 1 0 11-1.42-1.42l.71-.7zM17 9a1 1 0 110 2h-1a1 1 0 110-2h1zM4 9a1 1 0 110 2H3a1 1 0 110-2h1zm10.66 5.66a1 1 0 011.42 1.42l-.71.7a1 1 0 11-1.41-1.41l.7-.71zM5.05 4.22a1 1 0 011.41-1.41l.71.7A1 1 0 115.75 4.9l-.7-.7zM10 16a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zm-4.24-1.34a1 1 0 010 1.42l-.7.7a1 1 0 11-1.42-1.41l.71-.71a1 1 0 011.41 0zM10 5a5 5 0 100 10 5 5 0 000-10z" />
        ) : (
          <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
        )}
      </svg>
    </button>
  );
}
