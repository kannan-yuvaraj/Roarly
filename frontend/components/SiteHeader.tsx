"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/brand/Logo";
import { SiteCommands } from "@/components/SiteCommands";
import { ThemeToggle } from "@/components/ThemeToggle";

const LINKS = [
  { href: "/", label: "Fix a PDF" },
  { href: "/documents", label: "My documents" },
  { href: "/help", label: "Help" },
  { href: "/settings", label: "Settings" },
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="on-brand no-print bg-brand text-brand-ink">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-7 gap-y-1 px-5 pb-2 pt-4 sm:px-8">
        <Link href="/" aria-label="Roarly home" className="flex items-center gap-2">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="order-last -mx-1.5 flex w-[calc(100%+0.75rem)] flex-wrap justify-between sm:order-none sm:mx-0 sm:w-auto">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="whitespace-nowrap px-1.5 py-2.5 text-[0.9375rem] font-semibold sm:px-2.5 sm:text-base decoration-[3px] underline-offset-[0.4em] hover:underline aria-[current=page]:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <SiteCommands />
          <ThemeToggle className="border-transparent text-brand-ink hover:border-brand-ink" />
        </div>
      </div>
    </header>
  );
}
